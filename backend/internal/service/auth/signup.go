package auth

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math/big"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/cmd/config"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/jwt"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/args"
	"github.com/miketsu-inc/reservations/backend/internal/keys"
	"github.com/miketsu-inc/reservations/backend/internal/repository"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
	"github.com/miketsu-inc/reservations/backend/pkg/oauthutil"
	"github.com/redis/go-redis/v9"
	"github.com/riverqueue/river"
	"golang.org/x/text/language"
)

const (
	// the verification email template says the code is valid for 10 minutes
	signupCodeTTL           = 10 * time.Minute
	signupCodeCooldown      = time.Minute
	maxSignupCodeAttempts   = 5
	maxSignupCodesPerHour   = 10
	signupCodeSendsInterval = time.Hour
)

// Account details are only saved once the email is verified, until then they
// wait in the kv store under a random token that only the browser that signed
// up knows. This way someone else signing up with the same email can't
// overwrite the details (and the password) of the pending signup.
type pendingSignup struct {
	FirstName    string `json:"first_name"`
	LastName     string `json:"last_name"`
	Email        string `json:"email"`
	PhoneNumber  string `json:"phone_number"`
	PasswordHash string `json:"password_hash"`
	Language     string `json:"language"`
}

type UserSignupInput struct {
	FirstName   string
	LastName    string
	Email       string
	PhoneNumber string
	Password    string
}

type UserSignupResult struct {
	Token string
}

// Behaves the same whether the email already has an account or not, so the
// signup form can't be used to find out which emails are registered. Only
// someone who can read the inbox gets to know, after entering the code.
//
// TODO: every request hashes the password at bcrypt cost 14 (about a second of
// CPU) and the limits are per email, so cycling emails can keep the server
// busy. Add a per IP rate limit to this endpoint.
func (s *Service) UserSignup(ctx context.Context, lang language.Tag, input UserSignupInput) (UserSignupResult, error) {
	err := s.reserveSignupCodeSend(ctx, input.Email)
	if err != nil {
		return UserSignupResult{}, err
	}

	passwordHash, err := hashPassword(input.Password)
	if err != nil {
		return UserSignupResult{}, fmt.Errorf("error hashing password: %w", err)
	}

	data, err := json.Marshal(pendingSignup{
		FirstName:    input.FirstName,
		LastName:     input.LastName,
		Email:        input.Email,
		PhoneNumber:  input.PhoneNumber,
		PasswordHash: passwordHash,
		Language:     lang.String(),
	})
	if err != nil {
		return UserSignupResult{}, fmt.Errorf("error encoding pending signup: %w", err)
	}

	token, err := oauthutil.RandomString(32)
	if err != nil {
		return UserSignupResult{}, fmt.Errorf("error generating signup token: %w", err)
	}

	key := keys.PendingSignup{Token: token}.String()

	pipe := s.kv.TxPipeline()
	pipe.HSet(ctx, key, "data", data)
	pipe.Expire(ctx, key, signupCodeTTL)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return UserSignupResult{}, fmt.Errorf("error saving pending signup: %w", err)
	}

	err = s.sendSignupCode(ctx, key, input.Email, lang)
	if err != nil {
		return UserSignupResult{}, err
	}

	return UserSignupResult{Token: token}, nil
}

type VerifySignupInput struct {
	Token string
	Code  string
}

func (s *Service) VerifySignup(ctx context.Context, input VerifySignupInput) (jwt.TokenPair, error) {
	key := keys.PendingSignup{Token: input.Token}.String()

	pending, err := s.kv.HGetAll(ctx, key).Result()
	if err != nil {
		return jwt.TokenPair{}, fmt.Errorf("error getting pending signup: %w", err)
	}

	if pending["data"] == "" || pending["code"] == "" {
		return jwt.TokenPair{}, ErrSignupExpired
	}

	pipe := s.kv.TxPipeline()
	attempts := pipe.HIncrBy(ctx, key, "attempts", 1)
	ttl := pipe.TTL(ctx, key)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return jwt.TokenPair{}, fmt.Errorf("error counting verification attempts: %w", err)
	}

	// the signup expired since it was read and the increment recreated it without a ttl
	if ttl.Val() < 0 {
		s.kv.Del(ctx, key)
		return jwt.TokenPair{}, ErrSignupExpired
	}

	if attempts.Val() > maxSignupCodeAttempts {
		return jwt.TokenPair{}, ErrTooManyVerificationAttempts
	}

	if subtle.ConstantTimeCompare([]byte(input.Code), []byte(pending["code"])) != 1 {
		return jwt.TokenPair{}, ErrInvalidVerificationCode
	}

	// deleting first makes sure two concurrent requests with the right code
	// can't both create the user
	deleted, err := s.kv.Del(ctx, key).Result()
	if err != nil {
		return jwt.TokenPair{}, fmt.Errorf("error deleting pending signup: %w", err)
	}

	if deleted == 0 {
		return jwt.TokenPair{}, ErrSignupExpired
	}

	var signup pendingSignup
	err = json.Unmarshal([]byte(pending["data"]), &signup)
	if err != nil {
		return jwt.TokenPair{}, fmt.Errorf("error decoding pending signup: %w", err)
	}

	verifiedAt := time.Now()

	userId, err := uuid.NewV7()
	if err != nil {
		return jwt.TokenPair{}, fmt.Errorf("error creating user id: %w", err)
	}

	err = s.userRepo.NewUser(ctx, domain.User{
		Id:                userId,
		FirstName:         signup.FirstName,
		LastName:          signup.LastName,
		Email:             signup.Email,
		PhoneNumber:       &signup.PhoneNumber,
		PasswordHash:      &signup.PasswordHash,
		JwtRefreshVersion: 0,
		Language:          signup.Language,
		EmailVerifiedAt:   &verifiedAt,
	})
	if err != nil {
		if db.IsUniqueConstraintViolation(err, repository.UniqueUserEmailConstraint) {
			return jwt.TokenPair{}, s.existingAccountError(ctx, signup.Email)
		}

		return jwt.TokenPair{}, err
	}

	return newJwtTokens(userId, 0)
}

// The code proves the inbox belongs to the user, so it's safe to tell them the
// email already has an account, and which provider it signs in with
func (s *Service) existingAccountError(ctx context.Context, email string) error {
	user, err := s.userRepo.GetUserByEmail(ctx, email)
	if err != nil {
		return err
	}

	if user.AuthProvider != nil {
		return apperr.Wrap(domain.ErrEmailNotUnique, nil).With("auth_provider", user.AuthProvider.String())
	}

	return domain.ErrEmailNotUnique
}

type ResendSignupCodeInput struct {
	Token string
}

func (s *Service) ResendSignupCode(ctx context.Context, input ResendSignupCodeInput) error {
	key := keys.PendingSignup{Token: input.Token}.String()

	data, err := s.kv.HGet(ctx, key, "data").Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return ErrSignupExpired
		}

		return fmt.Errorf("error getting pending signup: %w", err)
	}

	var signup pendingSignup
	err = json.Unmarshal([]byte(data), &signup)
	if err != nil {
		return fmt.Errorf("error decoding pending signup: %w", err)
	}

	lang, err := language.Parse(signup.Language)
	if err != nil {
		return fmt.Errorf("error parsing pending signup language: %w", err)
	}

	err = s.reserveSignupCodeSend(ctx, signup.Email)
	if err != nil {
		return err
	}

	return s.sendSignupCode(ctx, key, signup.Email, lang)
}

// Sends are limited per email address, not per signup, so starting many
// signups can't be used to flood someone's inbox
func (s *Service) reserveSignupCodeSend(ctx context.Context, email string) error {
	ok, err := s.kv.SetNX(ctx, keys.SignupCodeCooldown{Email: email}.String(), 1, signupCodeCooldown).Result()
	if err != nil {
		return fmt.Errorf("error setting signup code cooldown: %w", err)
	}

	if !ok {
		return ErrVerificationCodeCooldown
	}

	sendsKey := keys.SignupCodeSends{Email: email}.String()

	pipe := s.kv.TxPipeline()
	sends := pipe.Incr(ctx, sendsKey)
	pipe.ExpireNX(ctx, sendsKey, signupCodeSendsInterval)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return fmt.Errorf("error counting signup code sends: %w", err)
	}

	if sends.Val() > maxSignupCodesPerHour {
		return ErrTooManyVerificationCodes
	}

	return nil
}

// Generates a new code for the pending signup, invalidating the previous one.
// Should only be called after reserveSignupCodeSend.
func (s *Service) sendSignupCode(ctx context.Context, key string, email string, lang language.Tag) error {
	code, err := newVerificationCode()
	if err != nil {
		return err
	}

	pipe := s.kv.TxPipeline()
	pipe.HSet(ctx, key, "code", code, "attempts", 0)
	pipe.Expire(ctx, key, signupCodeTTL)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return fmt.Errorf("error saving signup code: %w", err)
	}

	_, err = s.enqueuer.Insert(ctx, args.SignupVerificationEmail{
		Language: lang,
		Email:    email,
		Code:     code,
	}, &river.InsertOpts{})
	if err != nil {
		return fmt.Errorf("error scheduling signup verification email: %w", err)
	}

	// emails are not delivered in development, the code has to be visible somewhere
	if !config.LoadEnvVars().IsProd() {
		slog.InfoContext(ctx, "signup verification code", "email", email, "code", code)
	}

	return nil
}

func newVerificationCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", fmt.Errorf("error generating verification code: %w", err)
	}

	return fmt.Sprintf("%06d", n.Int64()), nil
}

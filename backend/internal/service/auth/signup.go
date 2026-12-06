package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/jwt"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/keys"
	"github.com/miketsu-inc/reservations/backend/internal/repository"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
	"github.com/miketsu-inc/reservations/backend/pkg/oauthutil"
	"github.com/redis/go-redis/v9"
	"golang.org/x/text/language"
)

// Outlives its codes, so an expired code only needs a new one instead of
// filling in the signup again
const pendingSignupTTL = time.Hour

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
	Token    string
	ResendIn time.Duration
}

// Behaves the same whether the email already has an account or not, so the
// signup form can't be used to find out which emails are registered. Only
// someone who can read the inbox gets to know, after entering the code.
func (s *Service) UserSignup(ctx context.Context, lang language.Tag, input UserSignupInput) (UserSignupResult, error) {
	// reserving first, so the send limits apply before the slow password hashing
	release, err := s.reserveVerificationSend(ctx, input.Email)
	if err != nil {
		return UserSignupResult{}, err
	}

	token, err := s.savePendingSignup(ctx, lang, input)
	if err == nil {
		err = s.issueVerificationCode(ctx, purposeSignup, token, input.Email, lang)
	}
	if err != nil {
		release()
		return UserSignupResult{}, err
	}

	return UserSignupResult{Token: token, ResendIn: verificationCooldown}, nil
}

func (s *Service) savePendingSignup(ctx context.Context, lang language.Tag, input UserSignupInput) (string, error) {
	passwordHash, err := hashPassword(input.Password)
	if err != nil {
		return "", fmt.Errorf("error hashing password: %w", err)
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
		return "", fmt.Errorf("error encoding pending signup: %w", err)
	}

	token, err := oauthutil.RandomString(32)
	if err != nil {
		return "", fmt.Errorf("error generating signup token: %w", err)
	}

	err = s.kv.Set(ctx, keys.PendingSignup{Token: token}.String(), data, pendingSignupTTL).Err()
	if err != nil {
		return "", fmt.Errorf("error saving pending signup: %w", err)
	}

	return token, nil
}

type VerifySignupInput struct {
	Token string
	Code  string
}

func (s *Service) VerifySignup(ctx context.Context, input VerifySignupInput) (jwt.TokenPair, error) {
	key := keys.PendingSignup{Token: input.Token}.String()

	err := s.checkVerificationCode(ctx, purposeSignup, input.Token, input.Code)
	if err != nil {
		if errors.Is(err, ErrVerificationCodeExpired) {
			return jwt.TokenPair{}, s.expiredSignupError(ctx, key)
		}

		return jwt.TokenPair{}, err
	}

	data, err := s.kv.GetDel(ctx, key).Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return jwt.TokenPair{}, ErrSignupExpired
		}

		return jwt.TokenPair{}, fmt.Errorf("error getting pending signup: %w", err)
	}

	var signup pendingSignup
	err = json.Unmarshal([]byte(data), &signup)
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

// A missing code is only worth a new code while the signup itself is still
// pending
func (s *Service) expiredSignupError(ctx context.Context, key string) error {
	exists, err := s.kv.Exists(ctx, key).Result()
	if err != nil {
		return fmt.Errorf("error checking pending signup: %w", err)
	}

	if exists == 0 {
		return ErrSignupExpired
	}

	return ErrVerificationCodeExpired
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

type ResendSignupCodeResult struct {
	ResendIn time.Duration
}

func (s *Service) ResendSignupCode(ctx context.Context, input ResendSignupCodeInput) (ResendSignupCodeResult, error) {
	key := keys.PendingSignup{Token: input.Token}.String()

	data, err := s.kv.Get(ctx, key).Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return ResendSignupCodeResult{}, ErrSignupExpired
		}

		return ResendSignupCodeResult{}, fmt.Errorf("error getting pending signup: %w", err)
	}

	var signup pendingSignup
	err = json.Unmarshal([]byte(data), &signup)
	if err != nil {
		return ResendSignupCodeResult{}, fmt.Errorf("error decoding pending signup: %w", err)
	}

	lang, err := language.Parse(signup.Language)
	if err != nil {
		return ResendSignupCodeResult{}, fmt.Errorf("error parsing pending signup language: %w", err)
	}

	resendIn, err := s.sendVerificationCode(ctx, purposeSignup, input.Token, signup.Email, lang)
	if err != nil {
		return ResendSignupCodeResult{}, err
	}

	return ResendSignupCodeResult{ResendIn: resendIn}, nil
}

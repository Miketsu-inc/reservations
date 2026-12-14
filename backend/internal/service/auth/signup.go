package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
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

const pendingSignupTTL = time.Hour

// Keyed by a random token instead of the email, so someone else signing up
// with the same email can't overwrite the pending details
type pendingSignup struct {
	FirstName    string       `json:"first_name"`
	LastName     string       `json:"last_name"`
	Email        string       `json:"email"`
	PhoneNumber  string       `json:"phone_number"`
	PasswordHash string       `json:"password_hash"`
	Language     language.Tag `json:"language"`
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

func (s *Service) UserSignup(ctx context.Context, lang language.Tag, input UserSignupInput) (UserSignupResult, error) {
	// reserving first, so the send limits apply before the slow password hashing
	release, err := s.reserveVerificationSend(ctx, input.Email)
	if err != nil {
		return UserSignupResult{}, err
	}

	token, err := s.savePendingSignup(ctx, lang, input)
	if err != nil {
		release()
		return UserSignupResult{}, err
	}

	err = s.issueVerificationCode(ctx, purposeSignup, token, input.Email, lang)
	if err != nil {
		release()
		return UserSignupResult{}, err
	}

	return UserSignupResult{Token: token, ResendIn: verificationCooldown}, nil
}

func (s *Service) savePendingSignup(ctx context.Context, lang language.Tag, input UserSignupInput) (string, error) {
	passwordHash, err := hashPassword(input.Password)
	if err != nil {
		return "", fmt.Errorf("hash password: %w", err)
	}

	data, err := json.Marshal(pendingSignup{
		FirstName:    input.FirstName,
		LastName:     input.LastName,
		Email:        input.Email,
		PhoneNumber:  input.PhoneNumber,
		PasswordHash: passwordHash,
		Language:     lang,
	})
	if err != nil {
		return "", fmt.Errorf("encode pending signup: %w", err)
	}

	token, err := oauthutil.RandomString(32)
	if err != nil {
		return "", fmt.Errorf("generate signup token: %w", err)
	}

	err = s.kv.Set(ctx, keys.PendingSignup{Token: token}.String(), data, pendingSignupTTL).Err()
	if err != nil {
		return "", fmt.Errorf("save pending signup: %w", err)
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

	signup, err := s.getPendingSignup(ctx, key)
	if err != nil {
		return jwt.TokenPair{}, err
	}

	verifiedAt := time.Now()

	userId, err := uuid.NewV7()
	if err != nil {
		return jwt.TokenPair{}, fmt.Errorf("generate user id: %w", err)
	}

	err = s.userRepo.NewUser(ctx, domain.User{
		Id:                userId,
		FirstName:         signup.FirstName,
		LastName:          signup.LastName,
		Email:             signup.Email,
		PhoneNumber:       &signup.PhoneNumber,
		PasswordHash:      &signup.PasswordHash,
		JwtRefreshVersion: 0,
		Language:          signup.Language.String(),
		EmailVerifiedAt:   &verifiedAt,
	})
	if db.IsUniqueConstraintViolation(err, repository.UniqueUserEmailConstraint) {
		s.deletePendingSignup(ctx, key)
		return jwt.TokenPair{}, s.existingAccountError(ctx, signup.Email)
	}
	// the pending signup is kept, so the user can retry with a new code
	if err != nil {
		return jwt.TokenPair{}, err
	}

	s.deletePendingSignup(ctx, key)

	return newJwtTokens(userId, 0)
}

func (s *Service) getPendingSignup(ctx context.Context, key string) (pendingSignup, error) {
	data, err := s.kv.Get(ctx, key).Bytes()
	if errors.Is(err, redis.Nil) {
		return pendingSignup{}, ErrSignupExpired
	}
	if err != nil {
		return pendingSignup{}, fmt.Errorf("get pending signup: %w", err)
	}

	var signup pendingSignup
	err = json.Unmarshal(data, &signup)
	if err != nil {
		return pendingSignup{}, fmt.Errorf("decode pending signup: %w", err)
	}

	return signup, nil
}

func (s *Service) deletePendingSignup(ctx context.Context, key string) {
	err := s.kv.Del(ctx, key).Err()
	if err != nil {
		slog.ErrorContext(ctx, "delete pending signup", "error", err)
	}
}

func (s *Service) expiredSignupError(ctx context.Context, key string) error {
	exists, err := s.kv.Exists(ctx, key).Result()
	if err != nil {
		return fmt.Errorf("check pending signup: %w", err)
	}

	if exists == 0 {
		return ErrSignupExpired
	}

	return ErrVerificationCodeExpired
}

func (s *Service) existingAccountError(ctx context.Context, email string) error {
	// the provider is only a hint for the page, so a failed lookup isn't an error
	user, err := s.userRepo.GetUserByEmail(ctx, email)
	if err != nil || user.AuthProvider == nil {
		return domain.ErrEmailNotUnique
	}

	return apperr.Wrap(domain.ErrEmailNotUnique, nil).With("auth_provider", user.AuthProvider.String())
}

type ResendSignupCodeInput struct {
	Token string
}

type ResendSignupCodeResult struct {
	ResendIn time.Duration
}

func (s *Service) ResendSignupCode(ctx context.Context, input ResendSignupCodeInput) (ResendSignupCodeResult, error) {
	key := keys.PendingSignup{Token: input.Token}.String()

	signup, err := s.getPendingSignup(ctx, key)
	if err != nil {
		return ResendSignupCodeResult{}, err
	}

	err = s.sendVerificationCode(ctx, purposeSignup, input.Token, signup.Email, signup.Language)
	if err != nil {
		return ResendSignupCodeResult{}, err
	}

	// so the new code doesn't outlive the signup
	err = s.kv.Expire(ctx, key, pendingSignupTTL).Err()
	if err != nil {
		slog.ErrorContext(ctx, "extend pending signup", "error", err)
	}

	return ResendSignupCodeResult{ResendIn: verificationCooldown}, nil
}

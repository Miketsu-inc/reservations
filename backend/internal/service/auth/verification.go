package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"math/big"
	"time"

	"github.com/miketsu-inc/reservations/backend/cmd/config"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/args"
	"github.com/miketsu-inc/reservations/backend/internal/keys"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
	"github.com/redis/go-redis/v9"
	"golang.org/x/text/language"
)

// Codes sent to an email address prove the user can read it. Sends are limited
// per email address across every purpose, so no flow can be used to flood
// someone's inbox.
const (
	// the verification email template says the code is valid for 10 minutes
	verificationCodeTTL      = 10 * time.Minute
	verificationCooldown     = time.Minute
	maxVerificationAttempts  = 5
	maxVerificationSendsHour = 10
)

// What a code proves, each purpose keeps its own codes so a code sent for one
// flow can't be used in another
type verificationPurpose string

const purposeSignup verificationPurpose = "signup"

// Sends a new code for the subject, the previous one stops working. The
// subject identifies what is being verified within the purpose, like a
// pending signup's token. Returns how long until another code can be sent.
func (s *Service) sendVerificationCode(ctx context.Context, purpose verificationPurpose, subject string, email string, lang language.Tag) (time.Duration, error) {
	err := s.reserveVerificationSend(ctx, email)
	if err != nil {
		return 0, err
	}

	code, err := newVerificationCode()
	if err != nil {
		return 0, err
	}

	key := keys.VerificationCode{Purpose: string(purpose), Subject: subject}.String()

	pipe := s.kv.TxPipeline()
	pipe.HSet(ctx, key, "hash", hashVerificationCode(code), "attempts", 0)
	pipe.Expire(ctx, key, verificationCodeTTL)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return 0, fmt.Errorf("error saving verification code: %w", err)
	}

	_, err = s.enqueuer.Insert(ctx, args.VerificationCodeEmail{
		Language:  lang,
		Email:     email,
		Code:      code,
		ExpiresAt: time.Now().Add(verificationCodeTTL),
	}, nil)
	if err != nil {
		return 0, fmt.Errorf("error scheduling verification email: %w", err)
	}

	// emails are not delivered in development, the code has to be visible somewhere
	if !config.LoadEnvVars().IsProd() {
		slog.InfoContext(ctx, "verification code", "purpose", purpose, "email", email, "code", code)
	}

	return verificationCooldown, nil
}

// Checks the code and uses it up when it's right, so it only succeeds once
// even for concurrent requests
func (s *Service) checkVerificationCode(ctx context.Context, purpose verificationPurpose, subject string, code string) error {
	key := keys.VerificationCode{Purpose: string(purpose), Subject: subject}.String()

	stored, err := s.kv.HGet(ctx, key, "hash").Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return ErrVerificationCodeExpired
		}

		return fmt.Errorf("error getting verification code: %w", err)
	}

	pipe := s.kv.TxPipeline()
	attempts := pipe.HIncrBy(ctx, key, "attempts", 1)
	ttl := pipe.TTL(ctx, key)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return fmt.Errorf("error counting verification attempts: %w", err)
	}

	// the code expired since it was read and the increment recreated it without a ttl
	if ttl.Val() < 0 {
		s.kv.Del(ctx, key)
		return ErrVerificationCodeExpired
	}

	if attempts.Val() > maxVerificationAttempts {
		return ErrTooManyVerificationAttempts
	}

	if subtle.ConstantTimeCompare([]byte(hashVerificationCode(code)), []byte(stored)) != 1 {
		return ErrInvalidVerificationCode
	}

	deleted, err := s.kv.Del(ctx, key).Result()
	if err != nil {
		return fmt.Errorf("error deleting verification code: %w", err)
	}

	if deleted == 0 {
		return ErrVerificationCodeExpired
	}

	return nil
}

func (s *Service) reserveVerificationSend(ctx context.Context, email string) error {
	cooldownKey := keys.VerificationCooldown{Email: email}.String()

	ok, err := s.kv.SetNX(ctx, cooldownKey, 1, verificationCooldown).Result()
	if err != nil {
		return fmt.Errorf("error setting verification code cooldown: %w", err)
	}

	if !ok {
		left, err := s.kv.PTTL(ctx, cooldownKey).Result()
		if err != nil || left < 0 {
			left = verificationCooldown
		}

		return apperr.Wrap(ErrVerificationCodeCooldown, nil).With("resend_in_seconds", int(math.Ceil(left.Seconds())))
	}

	sendsKey := keys.VerificationSends{Email: email}.String()

	pipe := s.kv.TxPipeline()
	sends := pipe.Incr(ctx, sendsKey)
	pipe.ExpireNX(ctx, sendsKey, time.Hour)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return fmt.Errorf("error counting verification code sends: %w", err)
	}

	if sends.Val() > maxVerificationSendsHour {
		return ErrTooManyVerificationCodes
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

// Only the hash is stored, so the codes can't be read out of the kv store
func hashVerificationCode(code string) string {
	sum := sha256.Sum256([]byte(code))
	return hex.EncodeToString(sum[:])
}

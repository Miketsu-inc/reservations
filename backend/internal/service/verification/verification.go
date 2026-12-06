package verification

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
	"github.com/miketsu-inc/reservations/backend/pkg/queue"
	"github.com/redis/go-redis/v9"
	"golang.org/x/text/language"
)

const (
	// the verification email template says the code is valid for 10 minutes
	CodeTTL         = 10 * time.Minute
	sendCooldown    = time.Minute
	maxAttempts     = 5
	maxSendsPerHour = 10
)

// What a code proves, each purpose keeps its own codes so a code sent for one
// flow can't be used in another
type Purpose string

const PurposeSignup Purpose = "signup"

// Sends codes to an email address to prove the user can read it. Sends are
// limited per email address across every purpose, so no flow can be used to
// flood someone's inbox.
type Service struct {
	kv       *redis.Client
	enqueuer queue.Enqueuer
}

func NewService(kv *redis.Client, enqueuer queue.Enqueuer) *Service {
	return &Service{kv: kv, enqueuer: enqueuer}
}

func (s *Service) SetEnqueuer(client queue.Enqueuer) {
	s.enqueuer = client
}

type SendResult struct {
	ResendIn time.Duration
}

// Sends a new code for the subject, the previous one stops working. The
// subject identifies what is being verified within the purpose, like a
// pending signup's token.
func (s *Service) Send(ctx context.Context, purpose Purpose, subject string, email string, lang language.Tag) (SendResult, error) {
	err := s.reserveSend(ctx, email)
	if err != nil {
		return SendResult{}, err
	}

	code, err := newCode()
	if err != nil {
		return SendResult{}, err
	}

	key := keys.VerificationCode{Purpose: string(purpose), Subject: subject}.String()

	pipe := s.kv.TxPipeline()
	pipe.HSet(ctx, key, "hash", hashCode(code), "attempts", 0)
	pipe.Expire(ctx, key, CodeTTL)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return SendResult{}, fmt.Errorf("error saving verification code: %w", err)
	}

	_, err = s.enqueuer.Insert(ctx, args.VerificationCodeEmail{
		Language:  lang,
		Email:     email,
		Code:      code,
		ExpiresAt: time.Now().Add(CodeTTL),
	}, nil)
	if err != nil {
		return SendResult{}, fmt.Errorf("error scheduling verification email: %w", err)
	}

	// emails are not delivered in development, the code has to be visible somewhere
	if !config.LoadEnvVars().IsProd() {
		slog.InfoContext(ctx, "verification code", "purpose", purpose, "email", email, "code", code)
	}

	return SendResult{ResendIn: sendCooldown}, nil
}

// Checks the code and uses it up when it's right, so it only succeeds once
// even for concurrent requests
func (s *Service) Check(ctx context.Context, purpose Purpose, subject string, code string) error {
	key := keys.VerificationCode{Purpose: string(purpose), Subject: subject}.String()

	stored, err := s.kv.HGet(ctx, key, "hash").Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return ErrCodeExpired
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
		return ErrCodeExpired
	}

	if attempts.Val() > maxAttempts {
		return ErrTooManyAttempts
	}

	if subtle.ConstantTimeCompare([]byte(hashCode(code)), []byte(stored)) != 1 {
		return ErrInvalidCode
	}

	deleted, err := s.kv.Del(ctx, key).Result()
	if err != nil {
		return fmt.Errorf("error deleting verification code: %w", err)
	}

	if deleted == 0 {
		return ErrCodeExpired
	}

	return nil
}

func (s *Service) reserveSend(ctx context.Context, email string) error {
	cooldownKey := keys.VerificationCooldown{Email: email}.String()

	ok, err := s.kv.SetNX(ctx, cooldownKey, 1, sendCooldown).Result()
	if err != nil {
		return fmt.Errorf("error setting verification code cooldown: %w", err)
	}

	if !ok {
		left, err := s.kv.PTTL(ctx, cooldownKey).Result()
		if err != nil || left < 0 {
			left = sendCooldown
		}

		return apperr.Wrap(ErrCooldown, nil).With("resend_in_seconds", int(math.Ceil(left.Seconds())))
	}

	sendsKey := keys.VerificationSends{Email: email}.String()

	pipe := s.kv.TxPipeline()
	sends := pipe.Incr(ctx, sendsKey)
	pipe.ExpireNX(ctx, sendsKey, time.Hour)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return fmt.Errorf("error counting verification code sends: %w", err)
	}

	if sends.Val() > maxSendsPerHour {
		return ErrTooManySends
	}

	return nil
}

func newCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", fmt.Errorf("error generating verification code: %w", err)
	}

	return fmt.Sprintf("%06d", n.Int64()), nil
}

// Only the hash is stored, so the codes can't be read out of the kv store
func hashCode(code string) string {
	sum := sha256.Sum256([]byte(code))
	return hex.EncodeToString(sum[:])
}

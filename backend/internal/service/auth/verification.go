package auth

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"math/big"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/cmd/config"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/args"
	"github.com/miketsu-inc/reservations/backend/internal/keys"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
	"github.com/redis/go-redis/v9"
	"golang.org/x/text/language"
)

const (
	// the verification email template says the code is valid for 10 minutes
	verificationCodeTTL      = 10 * time.Minute
	verificationCooldown     = time.Minute
	maxVerificationAttempts  = 5
	maxVerificationSendsHour = 10
	maxVerificationSendsDay  = 20
)

type verificationPurpose string

const purposeSignup verificationPurpose = "signup"

func (s *Service) sendVerificationCode(ctx context.Context, purpose verificationPurpose, subject string, email string, lang language.Tag) (time.Duration, error) {
	release, err := s.reserveVerificationSend(ctx, email)
	if err != nil {
		return 0, err
	}

	err = s.issueVerificationCode(ctx, purpose, subject, email, lang)
	if err != nil {
		release()
		return 0, err
	}

	return verificationCooldown, nil
}

// The returned release gives the send back when no email ends up being sent
func (s *Service) reserveVerificationSend(ctx context.Context, email string) (func(), error) {
	cooldownKey := keys.VerificationCooldown{Email: email}.String()
	sendsKey := keys.VerificationSends{Email: email}.String()
	sendsDayKey := keys.VerificationSendsDay{Email: email}.String()

	ok, err := s.kv.SetNX(ctx, cooldownKey, 1, verificationCooldown).Result()
	if err != nil {
		return nil, fmt.Errorf("error setting verification code cooldown: %w", err)
	}

	if !ok {
		left, err := s.kv.PTTL(ctx, cooldownKey).Result()
		if err != nil || left < 0 {
			left = verificationCooldown
		}

		return nil, apperr.Wrap(ErrVerificationCodeCooldown, nil).With("resend_in_seconds", int(math.Ceil(left.Seconds())))
	}

	pipe := s.kv.TxPipeline()
	sends := pipe.Incr(ctx, sendsKey)
	pipe.ExpireNX(ctx, sendsKey, time.Hour)
	sendsDay := pipe.Incr(ctx, sendsDayKey)
	pipe.ExpireNX(ctx, sendsDayKey, 24*time.Hour)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return nil, fmt.Errorf("error counting verification code sends: %w", err)
	}

	if sends.Val() > maxVerificationSendsHour || sendsDay.Val() > maxVerificationSendsDay {
		return nil, ErrTooManyVerificationCodes
	}

	release := func() {
		// the request may already be cancelled when this runs
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 3*time.Second)
		defer cancel()

		pipe := s.kv.TxPipeline()
		pipe.Del(ctx, cooldownKey)
		pipe.Decr(ctx, sendsKey)
		pipe.ExpireNX(ctx, sendsKey, time.Hour)
		pipe.Decr(ctx, sendsDayKey)
		pipe.ExpireNX(ctx, sendsDayKey, 24*time.Hour)
		_, err := pipe.Exec(ctx)
		if err != nil {
			slog.ErrorContext(ctx, "error releasing verification code send", "error", err)
		}
	}

	return release, nil
}

func (s *Service) issueVerificationCode(ctx context.Context, purpose verificationPurpose, subject string, email string, lang language.Tag) error {
	code, err := newVerificationCode()
	if err != nil {
		return err
	}

	codeId := uuid.NewString()
	key := keys.VerificationCode{Purpose: string(purpose), Subject: subject}.String()

	// The job only gets the code's id, so codes stay out of the job table and
	// a code replaced or used up before sending is never sent
	pipe := s.kv.TxPipeline()
	pipe.HSet(ctx, key, "id", codeId, "code", code, "attempts", 0)
	pipe.Expire(ctx, key, verificationCodeTTL)
	pipe.Set(ctx, keys.VerificationEmail{CodeId: codeId}.String(), key, verificationCodeTTL)
	_, err = pipe.Exec(ctx)
	if err != nil {
		return fmt.Errorf("error saving verification code: %w", err)
	}

	_, err = s.enqueuer.Insert(ctx, args.VerificationCodeEmail{
		Language: lang,
		Email:    email,
		CodeId:   codeId,
	}, nil)
	if err != nil {
		return fmt.Errorf("error scheduling verification email: %w", err)
	}

	if !config.LoadEnvVars().IsProd() {
		slog.InfoContext(ctx, "verification code", "purpose", purpose, "email", email, "code", code)
	}

	return nil
}

func (s *Service) VerificationCodeToSend(ctx context.Context, codeId string) (string, error) {
	key, err := s.kv.Get(ctx, keys.VerificationEmail{CodeId: codeId}.String()).Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return "", nil
		}

		return "", fmt.Errorf("error getting verification code key: %w", err)
	}

	values, err := s.kv.HMGet(ctx, key, "id", "code").Result()
	if err != nil {
		return "", fmt.Errorf("error getting verification code: %w", err)
	}

	id, _ := values[0].(string)
	code, _ := values[1].(string)
	if id != codeId {
		return "", nil
	}

	return code, nil
}

func (s *Service) checkVerificationCode(ctx context.Context, purpose verificationPurpose, subject string, code string) error {
	key := keys.VerificationCode{Purpose: string(purpose), Subject: subject}.String()

	stored, err := s.kv.HGet(ctx, key, "code").Result()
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

	if subtle.ConstantTimeCompare([]byte(code), []byte(stored)) != 1 {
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

func newVerificationCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", fmt.Errorf("error generating verification code: %w", err)
	}

	return fmt.Sprintf("%06d", n.Int64()), nil
}

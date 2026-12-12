package keys

import (
	"fmt"
)

type PasswordReset struct {
	Token string
}

func (k PasswordReset) String() string {
	return fmt.Sprintf("password_reset:%s", k.Token)
}

type PendingSignup struct {
	Token string
}

func (k PendingSignup) String() string {
	return fmt.Sprintf("pending_signup:%s", k.Token)
}

type VerificationCode struct {
	Purpose string
	Subject string
}

func (k VerificationCode) String() string {
	return fmt.Sprintf("verification_code:%s:%s", k.Purpose, k.Subject)
}

type VerificationCooldown struct {
	Email string
}

func (k VerificationCooldown) String() string {
	return fmt.Sprintf("verification_cooldown:%s", k.Email)
}

type VerificationSends struct {
	Email string
}

func (k VerificationSends) String() string {
	return fmt.Sprintf("verification_sends:%s", k.Email)
}

type VerificationSendsDay struct {
	Email string
}

func (k VerificationSendsDay) String() string {
	return fmt.Sprintf("verification_sends_day:%s", k.Email)
}

// Points a queued email at the code it should contain
type VerificationEmail struct {
	CodeId string
}

func (k VerificationEmail) String() string {
	return fmt.Sprintf("verification_email:%s", k.CodeId)
}

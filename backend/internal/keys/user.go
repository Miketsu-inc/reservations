package keys

import (
	"fmt"
	"strings"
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

type SignupCodeCooldown struct {
	Email string
}

func (k SignupCodeCooldown) String() string {
	return fmt.Sprintf("signup_code_cooldown:%s", strings.ToLower(k.Email))
}

type SignupCodeSends struct {
	Email string
}

func (k SignupCodeSends) String() string {
	return fmt.Sprintf("signup_code_sends:%s", strings.ToLower(k.Email))
}

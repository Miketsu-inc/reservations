package verification

import "github.com/miketsu-inc/reservations/backend/pkg/apperr"

var ErrCodeExpired = &apperr.Error{Code: "verification_code_expired", Message: "the verification code expired, request a new one"}
var ErrInvalidCode = &apperr.Error{Code: "invalid_verification_code", Message: "incorrect verification code"}
var ErrTooManyAttempts = &apperr.Error{Code: "too_many_verification_attempts", Message: "too many incorrect attempts, request a new code"}
var ErrCooldown = &apperr.Error{Code: "verification_code_cooldown", Message: "a code was sent recently, please wait before requesting a new one"}
var ErrTooManySends = &apperr.Error{Code: "too_many_verification_codes", Message: "too many codes requested, please try again later"}

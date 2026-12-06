package auth

import (
	"net/http"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	merchantServ "github.com/miketsu-inc/reservations/backend/internal/service/merchant"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
)

var ErrStatus = apperr.StatusMap{
	ErrIncorrectEmailOrPassword:  http.StatusUnauthorized,
	ErrOauthAccountAlreadyExists: http.StatusConflict,
	ErrOauthEmailUnavailable:     http.StatusBadRequest,
	ErrInvalidResetToken:         http.StatusBadRequest,
	domain.ErrEmailNotUnique:     http.StatusConflict,
	ErrSignupExpired:             http.StatusGone,

	ErrVerificationCodeExpired:     http.StatusGone,
	ErrInvalidVerificationCode:     http.StatusBadRequest,
	ErrTooManyVerificationAttempts: http.StatusTooManyRequests,
	ErrVerificationCodeCooldown:    http.StatusTooManyRequests,
	ErrTooManyVerificationCodes:    http.StatusTooManyRequests,

	merchantServ.ErrMerchantUrlNotUnique: http.StatusConflict,
	merchantServ.ErrInvalidMerchantUrl:   http.StatusBadRequest,
}

var ErrIncorrectEmailOrPassword = &apperr.Error{Code: "incorrect_email_or_password", Message: "incorrect email or password"}
var ErrOauthAccountAlreadyExists = &apperr.Error{Code: "oauth_account_already_exists", Message: "account with this email already exists"}
var ErrOauthEmailUnavailable = &apperr.Error{Code: "oauth_email_unavailable", Message: "oauth provider did not return a usable email address"}
var ErrInvalidResetToken = &apperr.Error{Code: "invalid_reset_token", Message: "invalid or expired password reset token"}
var ErrSignupExpired = &apperr.Error{Code: "signup_expired", Message: "signup expired, please sign up again"}
var ErrVerificationCodeExpired = &apperr.Error{Code: "verification_code_expired", Message: "the verification code expired, request a new one"}
var ErrInvalidVerificationCode = &apperr.Error{Code: "invalid_verification_code", Message: "incorrect verification code"}
var ErrTooManyVerificationAttempts = &apperr.Error{Code: "too_many_verification_attempts", Message: "too many incorrect attempts, request a new code"}
var ErrVerificationCodeCooldown = &apperr.Error{Code: "verification_code_cooldown", Message: "a code was sent recently, please wait before requesting a new one"}
var ErrTooManyVerificationCodes = &apperr.Error{Code: "too_many_verification_codes", Message: "too many codes requested, please try again later"}

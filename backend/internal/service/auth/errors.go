package auth

import (
	"net/http"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	merchantServ "github.com/miketsu-inc/reservations/backend/internal/service/merchant"
	"github.com/miketsu-inc/reservations/backend/internal/service/verification"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
)

var ErrStatus = apperr.StatusMap{
	ErrIncorrectEmailOrPassword:  http.StatusUnauthorized,
	ErrOauthAccountAlreadyExists: http.StatusConflict,
	ErrOauthEmailUnavailable:     http.StatusBadRequest,
	ErrInvalidResetToken:         http.StatusBadRequest,
	domain.ErrEmailNotUnique:     http.StatusConflict,
	ErrSignupExpired:             http.StatusGone,

	verification.ErrCodeExpired:     http.StatusGone,
	verification.ErrInvalidCode:     http.StatusBadRequest,
	verification.ErrTooManyAttempts: http.StatusTooManyRequests,
	verification.ErrCooldown:        http.StatusTooManyRequests,
	verification.ErrTooManySends:    http.StatusTooManyRequests,

	merchantServ.ErrMerchantUrlNotUnique: http.StatusConflict,
	merchantServ.ErrInvalidMerchantUrl:   http.StatusBadRequest,
}

var ErrIncorrectEmailOrPassword = &apperr.Error{Code: "incorrect_email_or_password", Message: "incorrect email or password"}
var ErrOauthAccountAlreadyExists = &apperr.Error{Code: "oauth_account_already_exists", Message: "account with this email already exists"}
var ErrOauthEmailUnavailable = &apperr.Error{Code: "oauth_email_unavailable", Message: "oauth provider did not return a usable email address"}
var ErrInvalidResetToken = &apperr.Error{Code: "invalid_reset_token", Message: "invalid or expired password reset token"}
var ErrSignupExpired = &apperr.Error{Code: "signup_expired", Message: "signup expired, please sign up again"}

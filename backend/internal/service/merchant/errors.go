package merchant

import (
	"net/http"

	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
)

var ErrStatus = apperr.StatusMap{
	ErrMerchantUrlNotUnique: http.StatusConflict,
	ErrInvalidMerchantUrl:   http.StatusBadRequest,
	ErrMerchantNotFound:     http.StatusNotFound,

	ErrUnsupportedCurrency: http.StatusBadRequest,

	ErrInvalidBusinessHoursRange: http.StatusBadRequest,
	ErrOverlappingBusinessHours:  http.StatusBadRequest,

	ErrEmployeeNotFound:        http.StatusNotFound,
	ErrMerchantServiceMismatch: http.StatusForbidden,
	ErrInvalidBookingType:      http.StatusForbidden,
}

var ErrMerchantUrlNotUnique = &apperr.Error{Code: "merchant_url_not_unique", Message: "this merchant url is already used"}
var ErrInvalidMerchantUrl = &apperr.Error{Code: "invalid_merchant_url", Message: "merchant url must be between 4 and 50 characters"}
var ErrMerchantNotFound = &apperr.Error{Code: "merchant_not_found", Message: "merchant not found"}
var ErrUnsupportedCurrency = &apperr.Error{Code: "unsupported_currency", Message: "this currency is not supported"}

var ErrInvalidBusinessHoursRange = &apperr.Error{Code: "invalid_business_hours_range", Message: "business hours must end after they start"}
var ErrOverlappingBusinessHours = &apperr.Error{Code: "overlapping_business_hours", Message: "business hours on the same day must not overlap"}

var ErrEmployeeNotFound = &apperr.Error{Code: "employee_not_found", Message: "there is no employee doing this service"}
var ErrMerchantServiceMismatch = &apperr.Error{Code: "merchant_service_mismatch", Message: "this service does not belong to this merchant"}
var ErrInvalidBookingType = &apperr.Error{Code: "invalid_booking_type", Message: "this service has invalid type"}

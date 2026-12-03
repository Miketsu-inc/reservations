package customer

import (
	"net/http"

	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
)

var ErrStatus = apperr.StatusMap{
	ErrCustomerTransferConflict:        http.StatusConflict,
	ErrCustomerNotFound:                http.StatusNotFound,
	ErrUserCustomerEmailCannotBeEdited: http.StatusForbidden,
}

var ErrCustomerTransferConflict = &apperr.Error{
	Code:    "customer_transfer_conflict",
	Message: "cannot transfer bookings because both customers participate in the same booking or recurring series",
}

var ErrCustomerNotFound = &apperr.Error{Code: "customer_not_found", Message: "customer not found for this id"}

var ErrUserCustomerEmailCannotBeEdited = &apperr.Error{
	Code:    "user_customer_email_cannot_be_edited",
	Message: "email of a customer created from user account cannot be edited",
}

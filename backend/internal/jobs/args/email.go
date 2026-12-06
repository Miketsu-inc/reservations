package args

import (
	"time"

	"github.com/google/uuid"
	"github.com/riverqueue/river"
	"golang.org/x/text/language"
)

type BookingConfirmationEmail struct {
	BookingId  int       `json:"booking_id"`
	CustomerId uuid.UUID `json:"customer_id"`
}

func (BookingConfirmationEmail) Kind() string { return "booking_confirmation_email" }

func (BookingConfirmationEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue: "email",
	}
}

type BookingStatusConfirmedEmail struct {
	BookingId  int       `json:"booking_id"`
	CustomerId uuid.UUID `json:"customer_id"`
}

func (BookingStatusConfirmedEmail) Kind() string { return "booking_status_confirmed_email" }

func (BookingStatusConfirmedEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue: "email",
	}
}

type BookingReminderEmail struct {
	BookingId        int       `json:"booking_id"`
	CustomerId       uuid.UUID `json:"customer_id"`
	ExpectedFromDate time.Time `json:"expected_from_date"`
}

func (BookingReminderEmail) Kind() string { return "booking_reminder_email" }

func (BookingReminderEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue: "email",
	}
}

type BookingCancellationEmail struct {
	BookingId          int       `json:"booking_id"`
	CustomerId         uuid.UUID `json:"customer_id"`
	CancellationReason string    `json:"cancellation_reason"`
}

func (BookingCancellationEmail) Kind() string { return "booking_cancellation_email" }

func (BookingCancellationEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue: "email",
	}
}

type BookingModificationEmail struct {
	BookingId      int       `json:"booking_id"`
	CustomerId     uuid.UUID `json:"customer_id"`
	OldServiceName string    `json:"service_name"`
	OldFromDate    time.Time `json:"old_from_date"`
	OldToDate      time.Time `json:"old_to_date"`
}

func (BookingModificationEmail) Kind() string { return "booking_modification_email" }

func (BookingModificationEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue: "email",
	}
}

type ForgotPasswordEmail struct {
	UserId uuid.UUID `json:"user_id"`
	Token  string    `json:"token"`
}

func (ForgotPasswordEmail) Kind() string { return "forgot_password_email" }

func (ForgotPasswordEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue: "email",
	}
}

type VerificationCodeEmail struct {
	Language  language.Tag `json:"language"`
	Email     string       `json:"email"`
	Code      string       `json:"code"`
	ExpiresAt time.Time    `json:"expires_at"`
}

func (VerificationCodeEmail) Kind() string { return "verification_code_email" }

// The code is only valid for minutes, so there's no point in the usual long
// retry schedule
func (VerificationCodeEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue:       "email",
		MaxAttempts: 3,
	}
}

type EmployeeInvitationEmail struct {
	Language     language.Tag `json:"language"`
	InvitationId int          `json:"invitation_id"`
	Token        string       `json:"token"`
}

func (EmployeeInvitationEmail) Kind() string { return "employee_invitation_email" }

func (EmployeeInvitationEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue: "email",
	}
}

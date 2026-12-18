package args

import (
	"time"

	"github.com/google/uuid"
	"github.com/riverqueue/river"
	"github.com/riverqueue/river/rivertype"
	"golang.org/x/text/language"
)

const (
	priorityAwaitedEmail = 1
	priorityEmail        = 2
)

// Sent when a booking is created but still waits for the merchant's approval.
type BookingPendingEmail struct {
	BookingId       int       `json:"booking_id"`
	CustomerId      uuid.UUID `json:"customer_id"`
	AddedByMerchant bool      `json:"added_by_merchant"`
}

func (BookingPendingEmail) Kind() string { return "booking_pending_email" }

func (BookingPendingEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue:    "email",
		Priority: priorityEmail,
	}
}

type ConfirmedVia string

const (
	ConfirmedViaApproval ConfirmedVia = "approval"
	ConfirmedViaAuto     ConfirmedVia = "auto"
	ConfirmedViaMerchant ConfirmedVia = "merchant"
)

type BookingConfirmationEmail struct {
	BookingId  int          `json:"booking_id"`
	CustomerId uuid.UUID    `json:"customer_id"`
	Via        ConfirmedVia `json:"via"`
}

func (BookingConfirmationEmail) Kind() string { return "booking_confirmation_email" }

func (BookingConfirmationEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue:    "email",
		Priority: priorityEmail,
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
		Queue:    "email",
		Priority: priorityEmail,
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
		Queue:    "email",
		Priority: priorityEmail,
	}
}

// Sent a few minutes after the merchant edits a booking. The Old fields hold what
// the customer last saw, and the worker compares them with the booking when it
// runs. Edits made in the meantime don't create new jobs, so they all end up in
// one email, and an edit that gets undone sends nothing.
type BookingModificationEmail struct {
	BookingId     int       `json:"booking_id" river:"unique"`
	CustomerId    uuid.UUID `json:"customer_id" river:"unique"`
	OldFromDate   time.Time `json:"old_from_date"`
	OldToDate     time.Time `json:"old_to_date"`
	OldEmployeeId *int      `json:"old_employee_id"`
}

func (BookingModificationEmail) Kind() string { return "booking_modification_email" }

const bookingModificationDelay = 5 * time.Minute

func (BookingModificationEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue:       "email",
		Priority:    priorityEmail,
		ScheduledAt: time.Now().Add(bookingModificationDelay),
		UniqueOpts: river.UniqueOpts{
			ByArgs: true,
			// a sent email must not block the next edit's email
			ByState: []rivertype.JobState{
				rivertype.JobStateAvailable,
				rivertype.JobStatePending,
				rivertype.JobStateRetryable,
				rivertype.JobStateRunning,
				rivertype.JobStateScheduled,
			},
		},
	}
}

// The series version of BookingModificationEmail, sent to the series' participants
// once when the merchant edits all future occurrences. BookingId is the edited
// occurrence, the first one the change applies to.
type BookingSeriesModificationEmail struct {
	BookingSeriesId int       `json:"booking_series_id" river:"unique"`
	CustomerId      uuid.UUID `json:"customer_id" river:"unique"`
	BookingId       int       `json:"booking_id"`
	OldRrule        string    `json:"old_rrule"`
	OldFromDate     time.Time `json:"old_from_date"`
	OldToDate       time.Time `json:"old_to_date"`
	OldEmployeeId   *int      `json:"old_employee_id"`
}

func (BookingSeriesModificationEmail) Kind() string { return "booking_series_modification_email" }

func (BookingSeriesModificationEmail) InsertOpts() river.InsertOpts {
	return BookingModificationEmail{}.InsertOpts()
}

type ForgotPasswordEmail struct {
	UserId uuid.UUID `json:"user_id"`
	Token  string    `json:"token"`
}

func (ForgotPasswordEmail) Kind() string { return "forgot_password_email" }

func (ForgotPasswordEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue:    "email",
		Priority: priorityAwaitedEmail,
	}
}

type VerificationCodeEmail struct {
	Language language.Tag `json:"language"`
	Email    string       `json:"email"`
	CodeId   string       `json:"code_id"`
}

func (VerificationCodeEmail) Kind() string { return "verification_code_email" }

func (VerificationCodeEmail) InsertOpts() river.InsertOpts {
	return river.InsertOpts{
		Queue:       "email",
		Priority:    priorityAwaitedEmail,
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
		Queue:    "email",
		Priority: priorityEmail,
	}
}

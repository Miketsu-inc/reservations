package domain

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/assert"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type BookingRepository interface {
	WithTx(tx db.DBTX) BookingRepository

	NewBooking(ctx context.Context, booking Booking) (int, error)
	NewBookings(ctx context.Context, bookings []Booking) ([]int, error)
	NewBookingPhases(ctx context.Context, bookingPhases []BookingPhase) error
	NewBookingParticipants(ctx context.Context, merchantId uuid.UUID, bookingParticipants []BookingParticipant) error

	DeleteBookingPhasesBatch(ctx context.Context, bookingIds []int) error
	DeleteBookingParticipantsBatch(ctx context.Context, bookingIds []int, participantIds []uuid.UUID) error

	UpdateBookingStatus(ctx context.Context, merchantId uuid.UUID, bookingId int, status types.BookingStatus) error
	UpdateBookingCoreBatch(ctx context.Context, merchantId uuid.UUID, bookingIds []int, serviceId *int, employeeId *int, fromDates []time.Time, toDates []time.Time, bookingType types.BookingType, status types.BookingStatus, merchantNote *string) error
	UpdateBookingSeriesOriginalDateAndVersion(ctx context.Context, bookingId int, seriesOriginalDate time.Time, seriesVersion int) error
	UpdateBookingPricePerPersonBatch(ctx context.Context, bookingIds []int, price currencyx.Price) error
	UpdateBookingTotalPriceBatch(ctx context.Context, bookingIds []int, prices []currencyx.Price) error
	UpdateBookingDetailsBatch(ctx context.Context, merchantId uuid.UUID, bookingIds []int, details []BookingDetails) error
	UpdateBookingEmployeeBatch(ctx context.Context, bookingIds []int, employeeId *int) error
	UpdateBookingOccurrencesBatch(ctx context.Context, bookingIds []int, fromDates, toDates []time.Time, seriesId int, seriesVersion int) error
	UpdateBookingParticipants(ctx context.Context, merchantId uuid.UUID, participants []BookingParticipant, updateStatusOnConflict bool) error
	UpdateParticipantStatus(ctx context.Context, bookingId int, participantId int, status types.BookingStatus) error
	UpdateParticipantCountBatch(ctx context.Context, bookingIds []int, participantDelta []int) ([]int, error)
	// decrements the participant count on every booking related to the customer
	DecrementEveryParticipantCountForCustomer(ctx context.Context, customerId uuid.UUID, merchantId uuid.UUID) error
	TransferBookingParticipants(ctx context.Context, merchantId uuid.UUID, fromCustomerId uuid.UUID, toCustomerId uuid.UUID) error
	TransferBookingSeriesParticipants(ctx context.Context, merchantId uuid.UUID, fromCustomerId uuid.UUID, toCustomerId uuid.UUID) error
	UpdateBookingPhasesBatch(ctx context.Context, bookingPhases []BookingPhase) error

	CancelBookingByMerchant(ctx context.Context, merchantId uuid.UUID, bookingId int, cancellationReason string) error
	CancelBookingByMerchantBatch(ctx context.Context, bookingIds []int) error
	DeleteAppointmentsByCustomer(ctx context.Context, customerId uuid.UUID, merchantId uuid.UUID) error
	DeleteParticipantByCustomer(ctx context.Context, customerId uuid.UUID, merchantId uuid.UUID) error

	GetBooking(ctx context.Context, bookingId int) (Booking, error)
	GetBookingsForCalendar(ctx context.Context, merchantId uuid.UUID, employeeId *int, startTime, endTime time.Time) ([]BookingForCalendar, error)
	GetBookingForCalendar(ctx context.Context, merchantId uuid.UUID, employeeId *int, bookingId int) (BookingForCalendar, error)
	GetBookingForExternalCalendar(ctx context.Context, bookingId int) (BookingForExternalCalendar, error)
	GetBookingForEmail(ctx context.Context, bookingId int, customerId uuid.UUID) (BookingForEmail, error)
	GetBookingParticipantByUser(ctx context.Context, bookingId int, userId uuid.UUID) (BookingParticipant, error)
	GetBookingParticipant(ctx context.Context, participantId int) (BookingParticipant, error)
	GetBookingParticipants(ctx context.Context, bookingId int) ([]BookingParticipant, error)
	GetParticipantCustomerIdsForBookings(ctx context.Context, bookingIds []int) (map[int][]uuid.UUID, error)
	GetUpcomingBookingsForUser(ctx context.Context, userId uuid.UUID, limit int, cursorStart time.Time, cursorId int) ([]BookingForUser, error)
	GetPastBookingsForUser(ctx context.Context, userId uuid.UUID, limit int, cursorStart time.Time, cursorId int) ([]BookingForUser, error)
	GetBookingDetailsForUser(ctx context.Context, bookingId int, userId uuid.UUID) (BookingDetailsForUser, error)
	GetBookingPhases(ctx context.Context, bookingId int) ([]BookingPhase, error)
	GetBookingCancelDeadline(ctx context.Context, bookingId int) (int, error)
	GetBookingsForCustomer(ctx context.Context, merchantId, customerId uuid.UUID, employeeId *int, statuses []types.BookingStatus, limit int, cursorStart time.Time, cursorId int) ([]BookingListItem, error)
	GetBookingsForEmployee(ctx context.Context, merchantId uuid.UUID, employeeId int, statuses []types.BookingStatus, limit int, cursorStart time.Time, cursorId int) ([]BookingListItem, error)

	// Bookings starting in [from, to), cancelled ones included
	GetBookingsForStatistics(ctx context.Context, merchantId uuid.UUID, from, to time.Time) ([]BookingForStatistics, error)
	// When each customer whose first visit falls in [from, to) first came
	GetFirstVisits(ctx context.Context, merchantId uuid.UUID, from, to time.Time) ([]time.Time, error)

	GetReservedTimesByEmployees(ctx context.Context, merchantId uuid.UUID, locationId int, employeeIds []int, startDate time.Time, endDate time.Time) (map[int][]BookingSlot, error)
	GetAvailableGroupBookings(ctx context.Context, merchantId uuid.UUID, serviceId int, locationId int, employeeIds []int, startDate time.Time, endDate time.Time) ([]AvailableGroupBooking, error)
	GetClosestAvailableGroupBooking(ctx context.Context, merchantId uuid.UUID, serviceId, locationId int, searchStart, searchEnd time.Time) (Booking, error)

	NewBookingSeries(ctx context.Context, bookingSeries BookingSeries) (BookingSeries, error)
	NewBookingSeriesParticipants(ctx context.Context, merchantId uuid.UUID, bookingSeriesParticipants []BookingSeriesParticipant) ([]BookingSeriesParticipant, error)
	NewBookingSeriesPhases(ctx context.Context, bookingSeriesPhases []BookingSeriesPhase) error

	UpdateBookingSeriesRrule(ctx context.Context, seriesId int, rrule string, dstart time.Time) (int, error)
	UpdateBookingSeriesGeneratedUntil(ctx context.Context, seriesId int, generatedUntil time.Time) error
	DeactivateBookingSeries(ctx context.Context, seriesId int) error
	UpdateBookingSeriesDetails(ctx context.Context, seriesId int, details BookingDetails) error
	UpdateBookingSeriesEmployee(ctx context.Context, seriesId int, employeeId *int) error

	DeleteBookingSeriesParticipants(ctx context.Context, seriesId int, customerIds []uuid.UUID) error

	GetBookingSeries(ctx context.Context, seriesId int) (BookingSeries, error)
	GetActiveBookingSeriesIds(ctx context.Context, tresholdTime time.Time) ([]int, error)
	// this query intentionally does not filter out completed bookings, because if it did
	// it would be hard to match the bookings to the generated occurrences
	GetFutureSeriesBookingsWithLock(ctx context.Context, seriesId, fromOccurrenceIndex, limit int) ([]Booking, error)
	GetSeriesLastOccurrenceIndex(ctx context.Context, seriesId int) (int, error)
	GetSeriesOccurrenceDateByIndex(ctx context.Context, seriesId int, occurrenceIndex int) (time.Time, error)
	GetBookingSeriesParticipants(ctx context.Context, seriesId int) ([]BookingSeriesParticipant, error)
	GetBookingSeriesPhases(ctx context.Context, seriesId int) ([]BookingSeriesPhase, error)
}

type Booking struct {
	Id                    int                 `db:"id"`
	Status                types.BookingStatus `db:"status"`
	BookingType           types.BookingType   `db:"booking_type"`
	IsRecurring           bool                `db:"is_recurring"`
	MerchantId            uuid.UUID           `db:"merchant_id"`
	EmployeeId            *int                `db:"employee_id"`
	ServiceId             *int                `db:"service_id"`
	LocationId            int                 `db:"location_id"`
	BookingSeriesId       *int                `db:"booking_series_id"`
	SeriesOriginalDate    *time.Time          `db:"series_original_date"`
	FromDate              time.Time           `db:"from_date"`
	ToDate                time.Time           `db:"to_date"`
	ServiceName           string              `db:"service_name"`
	PricePerPerson        currencyx.Price     `db:"price_per_person"`
	TotalPrice            currencyx.Price     `db:"total_price"`
	PriceType             types.PriceType     `db:"price_type"`
	FormattedLocation     string              `db:"formatted_location"`
	MerchantNote          *string             `db:"merchant_note"`
	MinParticipants       int                 `db:"min_participants"`
	MaxParticipants       int                 `db:"max_participants"`
	CurrentParticipants   int                 `db:"current_participants"`
	CancelledByMerchantAt *time.Time          `db:"cancelled_by_merchant_at"`
	CancellationReason    *string             `db:"cancellation_reason"`
	OccurrenceIndex       *int                `db:"occurrence_index"`
	SeriesVersion         *int                `db:"series_version"`
}

func (b Booking) IsCancelled() bool {
	return b.Status == types.BookingStatusCancelled
}

func (b Booking) IsCompleted() bool {
	return b.Status == types.BookingStatusCompleted
}

func (b Booking) IsNoShow() bool {
	return b.Status == types.BookingStatusNoShow
}

func (b Booking) IsPast() bool {
	return time.Now().UTC().After(b.FromDate)
}

func (b Booking) IsModifiable() bool {
	return b.CanModify() == nil
}

func (b Booking) IsGroupBooking() bool {
	return b.BookingType == types.BookingTypeClass || b.BookingType == types.BookingTypeEvent
}

func (b Booking) IsOwnedByMerchant(id uuid.UUID) bool {
	return b.MerchantId == id
}

func (b Booking) IsFull() bool {
	return b.CurrentParticipants >= b.MaxParticipants
}

func (b Booking) GetDuration() time.Duration {
	return b.ToDate.Sub(b.FromDate)
}

func (b Booking) CanModify() error {
	if b.IsCancelled() {
		return fmt.Errorf("booking has already been cancelled")
	}

	if b.IsCompleted() {
		return fmt.Errorf("you cannot modify completed bookings")
	}

	if b.IsNoShow() {
		return fmt.Errorf("you cannot modify no-show bookings")
	}

	return nil
}

func (b Booking) CanCancel() error {
	if b.IsPast() {
		return fmt.Errorf("you cannot cancel past bookings")
	}

	return b.CanModify()
}

func (b Booking) CanCancelWithDeadline(deadline time.Time) error {
	if time.Now().UTC().After(deadline) {
		return fmt.Errorf("it's too late to cancel this booking")
	}

	return b.CanModify()
}

func (b Booking) CanTransition(status types.BookingStatus) error {
	if b.IsCompleted() || b.IsNoShow() {
		return fmt.Errorf("you cannot modify %s bookings", b.Status)
	}

	if !b.IsPast() && status == types.BookingStatusCompleted {
		return fmt.Errorf("future bookings cannot be completed")
	}

	if !b.IsPast() && status == types.BookingStatusNoShow {
		return fmt.Errorf("future bookings cannot be no-show")
	}

	if b.Status != types.BookingStatusBooked && status == types.BookingStatusBooked {
		return fmt.Errorf("booking status cannot transition from %s to %s", b.Status, status)
	}

	if status == types.BookingStatusCancelled {
		return b.CanCancel()
	}

	return nil
}

func (b Booking) CanBookGroup(windowMin, windowMax int) error {
	assert.True(b.IsGroupBooking(), "this function should only be called on group bookings", b)

	if b.IsPast() {
		return fmt.Errorf("you cannot book past bookings")
	}

	err := b.CanModify()
	if err != nil {
		return err
	}

	if b.IsFull() {
		return fmt.Errorf("this booking is already full")
	}

	now := time.Now()

	if b.FromDate.Before(now.Add(time.Duration(windowMin) * time.Minute)) {
		return fmt.Errorf("must be booked at least %d minutes in advance", windowMin)
	}

	if b.FromDate.After(now.AddDate(0, windowMax, 0)) {
		return fmt.Errorf("cannot be booked more than %d months in advance", windowMax)
	}

	return nil
}

// struct just for db inserts and updates
type BookingDetails struct {
	PricePerPerson      currencyx.Price
	TotalPrice          currencyx.Price
	MerchantNote        *string
	MinParticipants     int
	MaxParticipants     int
	CurrentParticipants int
}

type BookingPhase struct {
	Id             int
	BookingId      int
	ServicePhaseId *int
	FromDate       time.Time
	ToDate         time.Time
	PhaseType      types.ServicePhaseType
	CreatedAt      time.Time
	UpdatedAt      time.Time
}

type BookingParticipant struct {
	Id                 int
	MerchantId         uuid.UUID
	Status             types.BookingStatus
	BookingId          int
	CustomerId         *uuid.UUID
	CustomerNote       *string
	CancelledAt        *time.Time
	CancellationReason *string
	CreatedAt          time.Time
	UpdatedAt          time.Time
}

func (bp BookingParticipant) IsCancelled() bool {
	return bp.Status == types.BookingStatusCancelled
}

func (bp BookingParticipant) IsCompleted() bool {
	return bp.Status == types.BookingStatusCompleted
}

func (bp BookingParticipant) IsNoShow() bool {
	return bp.Status == types.BookingStatusNoShow
}

func (bp BookingParticipant) IsModifiable() bool {
	return bp.CanModify() == nil
}

func (bp BookingParticipant) CanModify() error {
	if bp.IsCancelled() {
		return fmt.Errorf("booking has already been cancelled")
	}

	return nil
}

func (bp BookingParticipant) CanTransition(status types.BookingStatus) error {
	if bp.IsCancelled() || bp.IsCompleted() || bp.IsNoShow() {
		return fmt.Errorf("you cannot modify %s participant status", bp.Status)
	}

	if bp.Status != types.BookingStatusBooked && status == types.BookingStatusBooked {
		return fmt.Errorf("participant status cannot transition from %s to %s", bp.Status, status)
	}

	return nil
}

type PublicBookingDetails struct {
	ID                    int                        `db:"id"`
	BookingType           types.BookingType          `db:"booking_type"`
	BookingStatus         types.BookingStatus        `db:"booking_status"`
	IsRecurring           bool                       `db:"is_recurring"`
	FromDate              time.Time                  `db:"from_date"`
	ToDate                time.Time                  `db:"to_date"`
	HasCustomerNote       bool                       `db:"has_customer_note"`
	MerchantNote          *string                    `db:"merchant_note"`
	ServiceName           string                     `db:"service_name"`
	ServiceColor          *string                    `db:"service_color"`
	Price                 currencyx.Price            `db:"price_per_person"`
	PriceType             types.PriceType            `db:"price_type"`
	CurrentParticipants   int                        `db:"current_participants"`
	MaxParticipants       int                        `db:"max_participants"`
	Participants          []PublicBookingParticipant `db:"participants"`
	EmployeeId            *int                       `db:"employee_id"`
	EmployeeFirstName     *string                    `db:"employee_first_name"`
	EmployeeLastName      *string                    `db:"employee_last_name"`
	EmployeeAvatarImageId *uuid.UUID                 `db:"employee_avatar_image_id"`
}

type PublicBookingParticipant struct {
	CustomerId    uuid.UUID  `json:"customer_id"`
	FirstName     *string    `json:"first_name"`
	LastName      *string    `json:"last_name"`
	AvatarImageId *uuid.UUID `json:"avatar_image_id"`
}

type BookingForCalendar struct {
	ID              int                             `db:"id"`
	BookingType     types.BookingType               `db:"booking_type"`
	BookingStatus   types.BookingStatus             `db:"booking_status"`
	FromDate        time.Time                       `db:"from_date"`
	ToDate          time.Time                       `db:"to_date"`
	IsRecurring     bool                            `db:"is_recurring"`
	MerchantNote    *string                         `db:"merchant_note"`
	EmployeeId      *int                            `db:"employee_id"`
	IsUnassigned    bool                            `db:"is_unassigned"`
	ServiceId       *int                            `db:"service_id"`
	ServiceName     string                          `db:"service_name"`
	ServiceColor    *string                         `db:"service_color"`
	MaxParticipants int                             `db:"max_participants"`
	PricePerPerson  currencyx.Price                 `db:"price_per_person"`
	PriceType       types.PriceType                 `db:"price_type"`
	Participants    []BookingParticipantForCalendar `db:"participants"`
	Phases          []BookingPhaseForCalendar       `db:"phases"`
}

type BookingPhaseForCalendar struct {
	FromDate  time.Time              `json:"from_date"`
	ToDate    time.Time              `json:"to_date"`
	PhaseType types.ServicePhaseType `json:"phase_type"`
}

type BookingParticipantForCalendar struct {
	Id            int                 `json:"id" db:"id"`
	CustomerId    uuid.UUID           `json:"customer_id" db:"customer_id"`
	FirstName     *string             `json:"first_name" db:"first_name"`
	LastName      *string             `json:"last_name" db:"last_name"`
	CustomerNote  *string             `json:"customer_note" db:"customer_note"`
	Status        types.BookingStatus `json:"participant_status" db:"participant_status"`
	AvatarImageId *uuid.UUID          `json:"avatar_image_id" db:"avatar_image_id"`
}

type CalendarEvents struct {
	Bookings     []BookingForCalendar `json:"bookings"`
	BlockedTimes []BlockedTimeEvent   `json:"blocked_times"`
}

type BookingSlot struct {
	FromDate time.Time `db:"from_date"`
	ToDate   time.Time `db:"to_date"`
}

type BookingForEmail struct {
	Id                int                  `db:"id"`
	Status            types.BookingStatus  `db:"status"`
	FromDate          time.Time            `db:"from_date"`
	ToDate            time.Time            `db:"to_date"`
	ServiceName       string               `db:"service_name"`
	PricePerPerson    currencyx.Price      `db:"price_per_person"`
	PriceType         types.PriceType      `db:"price_type"`
	MerchantId        uuid.UUID            `db:"merchant_id"`
	MerchantName      string               `db:"merchant_name"`
	MerchantUrl       string               `db:"merchant_url"`
	Timezone          string               `db:"timezone"`
	FormattedLocation string               `db:"formatted_location"`
	GeoPoint          *types.GeoPoint      `db:"geo_point"`
	CustomerEmail     *string              `db:"customer_email"`
	ParticipantStatus *types.BookingStatus `db:"participant_status"`
	UserLanguage      *string              `db:"language"`
	EmployeeId        *int                 `db:"employee_id"`
	EmployeeFirstName *string              `db:"employee_first_name"`
	EmployeeLastName  *string              `db:"employee_last_name"`
	BookingSeriesId   *int                 `db:"booking_series_id"`
}

type BookingSeries struct {
	Id                  int               `db:"id"`
	BookingType         types.BookingType `db:"booking_type"`
	MerchantId          uuid.UUID         `db:"merchant_id"`
	EmployeeId          *int              `db:"employee_id"`
	ServiceId           *int              `db:"service_id"`
	LocationId          int               `db:"location_id"`
	Rrule               string            `db:"rrule"`
	Dstart              time.Time         `db:"dstart"`
	Timezone            string            `db:"timezone"`
	IsActive            bool              `db:"is_active"`
	GeneratedUntil      *time.Time        `db:"generated_until"`
	ServiceName         string            `db:"service_name"`
	PricePerPerson      currencyx.Price   `db:"price_per_person"`
	TotalPrice          currencyx.Price   `db:"total_price"`
	PriceType           types.PriceType   `db:"price_type"`
	FormattedLocation   string            `db:"formatted_location"`
	MinParticipants     int               `db:"min_participants"`
	MaxParticipants     int               `db:"max_participants"`
	CurrentParticipants int               `db:"current_participants"`
	Version             int               `db:"version"`
}

type BookingSeriesParticipant struct {
	Id              int        `db:"id"`
	MerchantId      uuid.UUID  `db:"merchant_id"`
	BookingSeriesId int        `db:"booking_series_id"`
	CustomerId      *uuid.UUID `db:"customer_id"`
	IsActive        bool       `db:"is_active"`
	DroppedOutAt    *time.Time `db:"dropped_out_at"`
	CreatedAt       time.Time  `db:"created_at"`
	UpdatedAt       time.Time  `db:"updated_at"`
}

type BookingSeriesPhase struct {
	Id              int                    `db:"id"`
	BookingSeriesId int                    `db:"booking_series_id"`
	ServicePhaseId  *int                   `db:"service_phase_id"`
	Name            string                 `db:"name"`
	Sequence        int                    `db:"sequence"`
	Duration        int                    `db:"duration"`
	PhaseType       types.ServicePhaseType `db:"phase_type"`
	CreatedAt       time.Time              `db:"created_at"`
	UpdatedAt       time.Time              `db:"updated_at"`
}

type BookingForExternalCalendar struct {
	Id                  int                 `json:"id" db:"id"`
	Status              types.BookingStatus `json:"status" db:"status"`
	BookingType         types.BookingType   `json:"booking_type" db:"booking_type"`
	EmployeeId          *int                `json:"employee_id" db:"employee_id"`
	ServiceName         string              `json:"service_name" db:"service_name"`
	ServiceDescription  *string             `json:"service_description" db:"service_description"`
	PriceType           types.PriceType     `json:"price_type" db:"price_type"`
	FormattedLocation   string              `json:"formatted_location" db:"formatted_location"`
	FromDate            time.Time           `json:"from_date" db:"from_date"`
	ToDate              time.Time           `json:"to_date" db:"to_date"`
	TotalPrice          currencyx.Price     `json:"total_price" db:"total_price"`
	MerchantNote        *string             `json:"merchant_note" db:"merchant_note"`
	CurrentParticipants int                 `json:"current_participants" db:"current_participants"`
}

type BookingForUser struct {
	Id                  int                 `db:"id"`
	Status              types.BookingStatus `db:"status"`
	ParticipantStatus   types.BookingStatus `db:"participant_status"`
	BookingType         types.BookingType   `db:"booking_type"`
	IsRecurring         bool                `db:"is_recurring"`
	FromDate            time.Time           `db:"from_date"`
	ToDate              time.Time           `db:"to_date"`
	PricePerPerson      currencyx.Price     `db:"price_per_person"`
	MerchantName        string              `db:"merchant_name"`
	MerchantLogoImageId *uuid.UUID          `db:"merchant_logo_image_id"`
	LocationImageId     *uuid.UUID          `db:"location_image_id"`
	ServiceName         string              `db:"service_name"`
}

type BookingDetailsForUser struct {
	Id                    int                 `db:"id"`
	Status                types.BookingStatus `db:"status"`
	ParticipantStatus     types.BookingStatus `db:"participant_status"`
	BookingType           types.BookingType   `db:"booking_type"`
	IsRecurring           bool                `db:"is_recurring"`
	FromDate              time.Time           `db:"from_date"`
	ToDate                time.Time           `db:"to_date"`
	PricePerPerson        currencyx.Price     `db:"price_per_person"`
	PriceType             types.PriceType     `db:"price_type"`
	ServiceName           string              `db:"service_name"`
	MerchantId            uuid.UUID           `db:"merchant_id"`
	MerchantName          string              `db:"merchant_name"`
	MerchantUrl           string              `db:"merchant_url"`
	CancelDeadline        int                 `db:"cancel_deadline"`
	LocationId            int                 `db:"location_id"`
	FormattedLocation     string              `db:"formatted_location"`
	GeoPoint              types.GeoPoint      `db:"geo_point"`
	EmployeeId            *int                `db:"employee_id"`
	EmployeeFirstName     *string             `db:"employee_first_name"`
	EmployeeLastName      *string             `db:"employee_last_name"`
	EmployeeAvatarImageId *uuid.UUID          `db:"employee_avatar_image_id"`
	Images                []LocationImage     `db:"-"`
	Review                *Review             `db:"-"`
}

type AvailableGroupBooking struct {
	Id                    int             `db:"id"`
	FromDate              time.Time       `db:"from_date"`
	ToDate                time.Time       `db:"to_date"`
	CurrentParticipants   int             `db:"current_participants"`
	MaxParticipants       int             `db:"max_participants"`
	Price                 currencyx.Price `db:"price"`
	PriceType             types.PriceType `db:"price_type"`
	EmployeeId            int             `db:"employee_id"`
	EmployeeFirstName     *string         `db:"employee_first_name"`
	EmployeeLastName      *string         `db:"employee_last_name"`
	EmployeeAvatarImageId *uuid.UUID      `db:"employee_avatar_image_id"`
}

type BookingListItem struct {
	Id                    int                  `db:"id"`
	BookingType           types.BookingType    `db:"booking_type"`
	IsRecurring           bool                 `db:"is_recurring"`
	FromDate              time.Time            `db:"from_date"`
	ToDate                time.Time            `db:"to_date"`
	ServiceName           string               `db:"service_name"`
	ServiceColor          *string              `db:"service_color"`
	FormattedLocation     string               `db:"formatted_location"`
	Price                 currencyx.Price      `db:"price"`
	PriceType             types.PriceType      `db:"price_type"`
	BookingStatus         types.BookingStatus  `db:"booking_status"`
	ParticipantStatus     *types.BookingStatus `db:"participant_status"`
	EmployeeId            *int                 `db:"employee_id"`
	EmployeeFirstName     *string              `db:"employee_first_name"`
	EmployeeLastName      *string              `db:"employee_last_name"`
	EmployeeAvatarImageId *uuid.UUID           `db:"employee_avatar_image_id"`
}

type BookingForStatistics struct {
	EmployeeId   *int      `db:"employee_id"`
	FromDate     time.Time `db:"from_date"`
	ToDate       time.Time `db:"to_date"`
	TotalPrice   float64   `db:"total_price"`
	CurrencyCode string    `db:"currency_code"`
	Cancelled    bool      `db:"cancelled"`
	NoShow       bool      `db:"no_show"`
}

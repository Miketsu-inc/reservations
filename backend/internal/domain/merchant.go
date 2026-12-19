package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type MerchantRepository interface {
	WithTx(tx db.DBTX) MerchantRepository

	// Insert a new Merchant to the database, creates the default preferences and an owner employee
	NewMerchant(ctx context.Context, userId uuid.UUID, merchant Merchant) error
	DeleteMerchant(ctx context.Context, employeeId int, merchantId uuid.UUID) error

	ChangeMerchantNameAndURL(ctx context.Context, merchantId uuid.UUID, name string, urlName string) error
	UpdateMerchantProfileSettings(ctx context.Context, merchantId uuid.UUID, settings MerchantProfileSettings) error
	UpdateSchedulingSettings(ctx context.Context, merchantId uuid.UUID, settings SchedulingSettings) error
	UpdatePrices(ctx context.Context, merchantId uuid.UUID, prices []PriceUpdate) error
	GetPricesForCurrencyChange(ctx context.Context, merchantId uuid.UUID) ([]CurrencyChangePrice, error)
	SetMerchantLogo(ctx context.Context, merchantId uuid.UUID, imageId *uuid.UUID) (*uuid.UUID, error)

	IsMerchantUrlUnique(ctx context.Context, urlName string) (bool, error)
	GetMerchant(ctx context.Context, merchantId uuid.UUID) (Merchant, error)
	GetMerchantIdByUrlName(ctx context.Context, urlName string) (uuid.UUID, error)
	GetMerchantUrlName(ctx context.Context, merchantId uuid.UUID) (string, error)
	GetMerchantTimezone(ctx context.Context, merchantId uuid.UUID) (*time.Location, error)
	GetMerchantCurrency(ctx context.Context, merchantId uuid.UUID) (string, error)
	GetMerchantSubscriptionTier(ctx context.Context, merchantId uuid.UUID) (types.SubTier, error)
	GetAllMerchantInfo(ctx context.Context, merchantId uuid.UUID) (MerchantInfo, error)
	GetMerchantProfileSettings(ctx context.Context, merchantId uuid.UUID) (MerchantProfileSettings, error)
	GetSchedulingSettings(ctx context.Context, merchantId uuid.UUID) (SchedulingSettings, error)
	GetBookingSettingsByMerchantAndService(ctx context.Context, merchantId uuid.UUID, serviceId int) (MerchantBookingSettings, error)
	GetMerchantSummary(ctx context.Context, merchantId uuid.UUID, locationId int) (MerchantSummary, error)

	NewBusinessHours(ctx context.Context, locationId int, businessHours BusinessHours) error
	DeleteOutdatedBusinessHours(ctx context.Context, locationId int, businessHours BusinessHours) error
	GetBusinessHours(ctx context.Context, merchantId uuid.UUID, locationId int) (BusinessHours, error)
	GetBusinessHoursForDay(ctx context.Context, merchantId uuid.UUID, locationId int, day int) ([]TimeSlot, error)
	// Get business hours for a location including only the first start and last ending time
	GetNormalizedBusinessHours(ctx context.Context, merchantId uuid.UUID, locationId int) (BusinessHours, error)
}

type Merchant struct {
	Id               uuid.UUID          `json:"ID"`
	Name             string             `json:"name"`
	UrlName          string             `json:"url_name"`
	ContactEmail     string             `json:"contact_email"`
	Introduction     string             `json:"introduction"`
	Announcement     string             `json:"announcement"`
	AboutUs          string             `json:"about_us"`
	PaymentInfo      string             `json:"payment_info"`
	CancelDeadline   int                `json:"cancel_deadline"`
	BookingWindowMin int                `json:"booking_window_min"`
	BookingWindowMax int                `json:"booking_window_max"`
	BufferTime       int                `json:"buffer_time"`
	ApprovalPolicy   types.ApprovalType `json:"approval_policy"`
	Timezone         string             `json:"timezone"`
	CurrencyCode     string             `json:"currency_code"`
	SubscriptionTier types.SubTier      `json:"subscription_tier"`
	IsListed         bool               `json:"is_listed"`
	LogoImageId      *uuid.UUID         `json:"logo_image_id"`
	CreatedAt        time.Time          `json:"created_at"`
	UpdatedAt        time.Time          `json:"updated_at"`
}

type TimeSlot struct {
	StartTime time.Time `db:"start_time"`
	EndTime   time.Time `db:"end_time"`
}

// An EndTime of 00:00 means the slot runs until midnight (24:00), the end of the day.
func (ts TimeSlot) EndsAtMidnight() bool {
	return ts.EndTime.Hour() == 0 && ts.EndTime.Minute() == 0
}

// On returns the absolute start and end of the slot on the given day in the given timezone.
func (ts TimeSlot) On(year int, month time.Month, day int, tz *time.Location) (time.Time, time.Time) {
	start := time.Date(year, month, day, ts.StartTime.Hour(), ts.StartTime.Minute(), 0, 0, tz)
	end := time.Date(year, month, day, ts.EndTime.Hour(), ts.EndTime.Minute(), 0, 0, tz)
	if ts.EndsAtMidnight() {
		end = time.Date(year, month, day+1, 0, 0, 0, 0, tz)
	}

	return start, end
}

// FormatEnd formats the end of the slot as HH:MM, using 24:00 for midnight.
func (ts TimeSlot) FormatEnd() string {
	if ts.EndsAtMidnight() {
		return "24:00"
	}

	return ts.EndTime.Format("15:04")
}

type BusinessHours map[int][]TimeSlot

type TimeRange struct {
	From time.Time
	To   time.Time
}

// OpenRanges is the business hours of a local day as absolute times, a slot
// ending at 00:00 runs until midnight
func (bh BusinessHours) OpenRanges(date time.Time) []TimeRange {
	slots := bh[int(date.Weekday())]
	ranges := make([]TimeRange, 0, len(slots))

	for _, slot := range slots {
		from := time.Date(date.Year(), date.Month(), date.Day(), slot.StartTime.Hour(), slot.StartTime.Minute(), 0, 0, date.Location())
		to := time.Date(date.Year(), date.Month(), date.Day(), slot.EndTime.Hour(), slot.EndTime.Minute(), 0, 0, date.Location())
		if !to.After(from) {
			to = time.Date(date.Year(), date.Month(), date.Day()+1, 0, 0, 0, 0, date.Location())
		}
		ranges = append(ranges, TimeRange{From: from, To: to})
	}

	return ranges
}

// OpenMinutes is how long the business is open on a local day
func (bh BusinessHours) OpenMinutes(date time.Time) int {
	minutes := 0
	for _, open := range bh.OpenRanges(date) {
		minutes += int(open.To.Sub(open.From).Minutes())
	}
	return minutes
}

type BusinessHoursStatus struct {
	IsOpen        bool
	CloseTime     *string
	NextOpenDay   *int
	DaysUntilOpen *int
}

type MerchantInfo struct {
	Id           uuid.UUID  `json:"merchant_id"`
	Name         string     `json:"merchant_name"`
	UrlName      string     `json:"url_name"`
	ContactEmail string     `json:"contact_email"`
	PhoneNumber  *string    `json:"phone_number"`
	Introduction string     `json:"introduction"`
	Announcement string     `json:"announcement"`
	AboutUs      string     `json:"about_us"`
	ParkingInfo  string     `json:"parking_info"`
	PaymentInfo  string     `json:"payment_info"`
	Timezone     string     `json:"timezone"`
	LogoImageId  *uuid.UUID `json:"logo_image_id"`

	LocationId        int             `json:"location_id"`
	Country           *string         `json:"country"`
	CountryCode       *string         `json:"country_code"`
	Region            *string         `json:"region"`
	City              *string         `json:"city"`
	PostalCode        *string         `json:"postal_code"`
	Address           *string         `json:"address"`
	FormattedLocation string          `json:"formatted_location"`
	GeoPoint          types.GeoPoint  `json:"geo_point"`
	Images            []LocationImage `json:"images"`

	BusinessHours       BusinessHours       `json:"business_hours"`
	BusinessHoursStatus BusinessHoursStatus `json:"business_hours_status"`
}

type MerchantProfileSettings struct {
	Introduction string     `db:"introduction"`
	Announcement string     `db:"announcement"`
	AboutUs      string     `db:"about_us"`
	ParkingInfo  string     `db:"parking_info"`
	PaymentInfo  string     `db:"payment_info"`
	CurrencyCode string     `db:"currency_code"`
	LogoImageId  *uuid.UUID `db:"logo_image_id"`
}

type CurrencyChangePrice struct {
	ServiceId     int        `db:"service_id"`
	ServiceName   string     `db:"service_name"`
	EmployeeId    *int       `db:"employee_id"`
	FirstName     string     `db:"first_name"`
	LastName      string     `db:"last_name"`
	AvatarImageId *uuid.UUID `db:"avatar_image_id"`
	Price         string     `db:"price"`
}

type PriceUpdate struct {
	ServiceId  int
	EmployeeId *int
	OldPrice   string
	NewPrice   string
}

type MerchantBookingSettings struct {
	BookingWindowMin int                `db:"booking_window_min"`
	BookingWindowMax int                `db:"booking_window_max"`
	BufferTime       int                `db:"buffer_time"`
	ApprovalPolicy   types.ApprovalType `db:"approval_policy"`
}

type SchedulingSettings struct {
	CancelDeadline   int                `db:"cancel_deadline"`
	BookingWindowMin int                `db:"booking_window_min"`
	BookingWindowMax int                `db:"booking_window_max"`
	BufferTime       int                `db:"buffer_time"`
	ApprovalPolicy   types.ApprovalType `db:"approval_policy"`
}

type MerchantSummary struct {
	Name              string     `db:"name"`
	FormattedLocation string     `db:"formatted_location"`
	LogoImageId       *uuid.UUID `db:"logo_image_id"`
}

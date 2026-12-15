package merchants

import (
	"net/http"
	"strconv"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	bookingServ "github.com/miketsu-inc/reservations/backend/internal/service/booking"
	catalogServ "github.com/miketsu-inc/reservations/backend/internal/service/catalog"
	customerServ "github.com/miketsu-inc/reservations/backend/internal/service/customer"
	externalcalendarServ "github.com/miketsu-inc/reservations/backend/internal/service/externalcalendar"
	mediaServ "github.com/miketsu-inc/reservations/backend/internal/service/media"
	merchantServ "github.com/miketsu-inc/reservations/backend/internal/service/merchant"
	teamServ "github.com/miketsu-inc/reservations/backend/internal/service/team"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
	"github.com/miketsu-inc/reservations/backend/pkg/oauthutil"
	"github.com/miketsu-inc/reservations/backend/pkg/validate"
)

// merchant routes are in router.go due to them being at the
// same level as the other authenticated merchant routes
// but not being grouped under a subroute
type Handler struct {
	service         *merchantServ.Service
	bookingServ     *bookingServ.Service
	teamServ        *teamServ.Service
	catalogServ     *catalogServ.Service
	customerServ    *customerServ.Service
	extcalendarServ *externalcalendarServ.Service
	mediaServ       *mediaServ.Service
}

func NewHandler(s *merchantServ.Service, bookingServ *bookingServ.Service, teamServ *teamServ.Service,
	catalogServ *catalogServ.Service, customerServ *customerServ.Service, extcalendarServ *externalcalendarServ.Service,
	mediaServ *mediaServ.Service) *Handler {
	return &Handler{service: s, bookingServ: bookingServ, teamServ: teamServ, catalogServ: catalogServ, customerServ: customerServ,
		extcalendarServ: extcalendarServ, mediaServ: mediaServ}
}

type meResp struct {
	UserId     uuid.UUID          `json:"user_id"`
	MerchantId uuid.UUID          `json:"merchant_id"`
	EmployeeId int                `json:"employee_id"`
	Role       types.EmployeeRole `json:"role"`
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) error {
	actor := actor.MustGetFromContext(r.Context())

	httputil.Success(w, http.StatusOK, mapToMeResp(actor))

	return nil
}

func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) error {
	err := h.service.Delete(r.Context())
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "Delete")
	}

	return nil
}

type updateNameReq struct {
	Name string `json:"name" validate:"required,max=100"`
}

func (h *Handler) UpdateName(w http.ResponseWriter, r *http.Request) error {
	var req updateNameReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	err := h.service.UpdateName(r.Context(), mapToUpdateNameInput(req))
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "UpdateName")
	}

	return nil
}

type getDashboardBookingsResp struct {
	Bookings []dashboardBookingResp `json:"bookings"`
}

type dashboardBookingResp struct {
	ID                  int                      `json:"id"`
	BookingType         types.BookingType        `json:"booking_type"`
	BookingStatus       types.BookingStatus      `json:"booking_status"`
	IsRecurring         bool                     `json:"is_recurring"`
	FromDate            time.Time                `json:"from_date"`
	ToDate              time.Time                `json:"to_date"`
	HasCustomerNote     bool                     `json:"has_customer_note"`
	MerchantNote        *string                  `json:"merchant_note"`
	ServiceName         string                   `json:"service_name"`
	ServiceColor        *string                  `json:"service_color"`
	Price               currencyx.FormattedPrice `json:"price"`
	PriceType           types.PriceType          `json:"price_type"`
	CurrentParticipants int                      `json:"current_participants"`
	MaxParticipants     int                      `json:"max_participants"`
	Participants        []customerResp           `json:"participants"`
	Employee            *employeeResp            `json:"employee"`
}

type customerResp struct {
	Id        uuid.UUID `json:"id"`
	FirstName *string   `json:"first_name"`
	LastName  *string   `json:"last_name"`
	AvatarUrl *string   `json:"avatar_url"`
}

type employeeResp struct {
	Id        int     `json:"id"`
	FirstName *string `json:"first_name"`
	LastName  *string `json:"last_name"`
	AvatarUrl *string `json:"avatar_url"`
}

func (h *Handler) GetDashboardBookings(w http.ResponseWriter, r *http.Request) error {
	view := chi.URLParam(r, "view")
	if view != "latest" && view != "upcoming" {
		return validate.NewError("view must be either latest or upcoming")
	}

	result, err := h.bookingServ.GetDashboardBookings(r.Context(), view)
	if err != nil {
		return bookingServ.ErrStatus.Resolve(err, "GetDashboardBookings")
	}

	httputil.Success(w, http.StatusOK, mapToGetDashboardBookingsResp(result))

	return nil
}

type dashboardStatisticsResp struct {
	PeriodStart           string `json:"period_start"`
	PeriodEnd             string `json:"period_end"`
	RevenueSum            string `json:"revenue_sum"`
	RevenueChange         int    `json:"revenue_change"`
	Bookings              int    `json:"bookings"`
	BookingsChange        int    `json:"bookings_change"`
	Cancellations         int    `json:"cancellations"`
	CancellationsChange   int    `json:"cancellations_change"`
	AverageDuration       int    `json:"average_duration"`
	AverageDurationChange int    `json:"average_duration_change"`
}

func dashboardPeriodFromRequest(r *http.Request) (int, error) {
	period, err := strconv.Atoi(r.URL.Query().Get("period"))
	if err != nil || (period != 7 && period != 30) {
		return 0, validate.NewError("period must be either 7 or 30")
	}

	return period, nil
}

func (h *Handler) GetDashboardStatistics(w http.ResponseWriter, r *http.Request) error {
	period, err := dashboardPeriodFromRequest(r)
	if err != nil {
		return err
	}

	timezone, err := time.LoadLocation(r.URL.Query().Get("time_zone"))
	if err != nil {
		return validate.NewError("invalid dashboard time zone")
	}

	statistics, err := h.service.GetDashboardStatistics(r.Context(), period, timezone)
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetDashboardStatistics")
	}

	httputil.Success(w, http.StatusOK, mapToDashboardStatisticsResp(statistics))

	return nil
}

type dashboardRevenueResp struct {
	PeriodStart string            `json:"period_start"`
	PeriodEnd   string            `json:"period_end"`
	Revenue     []revenueStatResp `json:"revenue"`
}

type revenueStatResp struct {
	Value          currencyx.Price          `json:"value"`
	FormattedValue currencyx.FormattedPrice `json:"formatted_value"`
	Day            string                   `json:"day"`
}

func (h *Handler) GetDashboardRevenue(w http.ResponseWriter, r *http.Request) error {
	period, err := dashboardPeriodFromRequest(r)
	if err != nil {
		return err
	}

	timezone, err := time.LoadLocation(r.URL.Query().Get("time_zone"))
	if err != nil {
		return validate.NewError("invalid dashboard time zone")
	}

	revenue, err := h.service.GetDashboardRevenue(r.Context(), period, timezone)
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetDashboardRevenue")
	}

	httputil.Success(w, http.StatusOK, mapToDashboardRevenueResp(revenue))

	return nil
}

type checkUrlReq struct {
	Name string `json:"merchant_name" validate:"required,max=100"`
}

type checkUrlResp struct {
	Name string `json:"merchant_url"`
}

func (h *Handler) CheckUrl(w http.ResponseWriter, r *http.Request) error {
	var req checkUrlReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	merchantUrl, err := h.service.CheckUrl(r.Context(), mapToCheckUrlInput(req))
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "CheckUrl")
	}

	httputil.Success(w, http.StatusOK, mapToCheckUrlResp(merchantUrl))

	return nil
}

type merchantProfileSettingsResp struct {
	Introduction string  `json:"introduction"`
	Announcement string  `json:"announcement"`
	AboutUs      string  `json:"about_us"`
	ParkingInfo  string  `json:"parking_info"`
	PaymentInfo  string  `json:"payment_info"`
	CurrencyCode string  `json:"currency_code"`
	LogoUrl      *string `json:"logo_url"`
}

func (h *Handler) GetMerchantProfileSettings(w http.ResponseWriter, r *http.Request) error {
	settings, err := h.service.GetMerchantProfileSettings(r.Context())
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetMerchantProfileSettings")
	}

	httputil.Success(w, http.StatusOK, mapToMerchantProfileSettingsResp(settings))

	return nil
}

type merchantProfileSettingsReq struct {
	Introduction string `json:"introduction" validate:"max=200"`
	Announcement string `json:"announcement" validate:"max=200"`
	AboutUs      string `json:"about_us" validate:"max=1000"`
	ParkingInfo  string `json:"parking_info" validate:"max=500"`
	PaymentInfo  string `json:"payment_info" validate:"max=500"`
	CurrencyCode string `json:"currency_code" validate:"required,len=3"`
}

func (h *Handler) UpdateMerchantProfileSettings(w http.ResponseWriter, r *http.Request) error {
	var req merchantProfileSettingsReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	err := h.service.UpdateMerchantProfileSettings(r.Context(), mapToMerchantProfileSettings(req))
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "UpdateMerchantProfileSettings")
	}

	return nil
}

type schedulingSettingsReq struct {
	CancelDeadline   int                `json:"cancel_deadline" validate:"min=0,max=4320"`
	BookingWindowMin int                `json:"booking_window_min" validate:"min=0,max=20160"`
	BookingWindowMax int                `json:"booking_window_max" validate:"min=1,max=12"`
	BufferTime       int                `json:"buffer_time" validate:"min=0,max=30"`
	ApprovalPolicy   types.ApprovalType `json:"approval_policy" validate:"required"`
}

type schedulingSettingsResp struct {
	CancelDeadline   int                `json:"cancel_deadline"`
	BookingWindowMin int                `json:"booking_window_min"`
	BookingWindowMax int                `json:"booking_window_max"`
	BufferTime       int                `json:"buffer_time"`
	ApprovalPolicy   types.ApprovalType `json:"approval_policy"`
}

func (h *Handler) GetSchedulingSettings(w http.ResponseWriter, r *http.Request) error {
	settings, err := h.service.GetSchedulingSettings(r.Context())
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetSchedulingSettings")
	}

	httputil.Success(w, http.StatusOK, mapToSchedulingSettingsResp(settings))

	return nil
}

func (h *Handler) UpdateSchedulingSettings(w http.ResponseWriter, r *http.Request) error {
	var req schedulingSettingsReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	err := h.service.UpdateSchedulingSettings(r.Context(), mapToSchedulingSettings(req))
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "UpdateSchedulingSettings")
	}

	return nil
}

type priceChangeResp struct {
	OldPrice  currencyx.FormattedPrice `json:"old_price"`
	NewPrice  currencyx.FormattedPrice `json:"new_price"`
	IsRounded bool                     `json:"is_rounded"`
}

type employeePriceChangeResp struct {
	EmployeeId int     `json:"employee_id"`
	FirstName  string  `json:"first_name"`
	LastName   string  `json:"last_name"`
	AvatarUrl  *string `json:"avatar_url"`
	priceChangeResp
}

type servicePriceChangeResp struct {
	Id             int                       `json:"id"`
	Name           string                    `json:"name"`
	Price          *priceChangeResp          `json:"price"`
	EmployeePrices []employeePriceChangeResp `json:"employee_prices"`
}

type currencyChangePreviewResp struct {
	RoundedCount  int                      `json:"rounded_count"`
	UnlistedCount int                      `json:"unlisted_count"`
	Services      []servicePriceChangeResp `json:"services"`
}

func (h *Handler) GetCurrencyChangePreview(w http.ResponseWriter, r *http.Request) error {
	preview, err := h.service.GetCurrencyChangePreview(r.Context(), r.URL.Query().Get("currency"))
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetCurrencyChangePreview")
	}

	httputil.Success(w, http.StatusOK, mapToCurrencyChangePreviewResp(preview))

	return nil
}

type businessHoursSettingsReq struct {
	BusinessHours map[int][]timeSlotResp `json:"business_hours"`
}

type timeSlotResp struct {
	StartTime string `json:"start_time"`
	EndTime   string `json:"end_time"`
}

func (h *Handler) GetBusinessHoursSettings(w http.ResponseWriter, r *http.Request) error {
	businessHours, err := h.service.GetBusinessHoursSettings(r.Context())
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetBusinessHoursSettings")
	}

	httputil.Success(w, http.StatusOK, mapToBusinessHoursResp(businessHours))

	return nil
}

func (h *Handler) UpdateBusinessHoursSettings(w http.ResponseWriter, r *http.Request) error {
	var req businessHoursSettingsReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	businessHours, err := mapToBusinessHours(req.BusinessHours)
	if err != nil {
		return validate.NewError(err.Error())
	}

	err = h.service.UpdateBusinessHoursSettings(r.Context(), businessHours)
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "UpdateBusinessHoursSettings")
	}

	return nil
}

func (h *Handler) GetNormalizedBusinessHours(w http.ResponseWriter, r *http.Request) error {
	businessHours, err := h.service.GetNormalizedBusinessHours(r.Context())
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetNormalizedBusinessHours")
	}

	httputil.Success(w, http.StatusOK, mapToGetNormalizedBusinessHoursResp(businessHours))

	return nil
}

type getTeamMembersForCalendarResp struct {
	Id        int     `json:"id"`
	FirstName string  `json:"first_name"`
	LastName  string  `json:"last_name"`
	AvatarUrl *string `json:"avatar_url"`
}

func (h *Handler) GetTeamForCalendar(w http.ResponseWriter, r *http.Request) error {
	teamMembers, err := h.teamServ.GetActiveMembers(r.Context())
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "GetTeamForCalendar")
	}

	httputil.Success(w, http.StatusOK, mapToGetTeamMembersForCalendarResp(teamMembers))

	return nil
}

type getServicesForCalendarResp struct {
	Id       *int                  `json:"id"`
	Name     *string               `json:"name"`
	Services []calendarServiceResp `json:"services"`
}

type calendarServiceResp struct {
	Id              int                       `json:"id"`
	Name            string                    `json:"name"`
	Duration        int                       `json:"duration"`
	Price           *currencyx.FormattedPrice `json:"price"`
	PriceType       types.PriceType           `json:"price_type"`
	Color           string                    `json:"color"`
	BookingType     types.BookingType         `json:"booking_type"`
	MaxParticipants int                       `json:"max_participants"`
	EmployeeIds     []int                     `json:"employee_ids"`
}

func (h *Handler) GetServicesForCalendar(w http.ResponseWriter, r *http.Request) error {
	services, err := h.catalogServ.GetServicesForCalendar(r.Context())
	if err != nil {
		return catalogServ.ErrStatus.Resolve(err, "GetServicesForCalendar")
	}

	httputil.Success(w, http.StatusOK, mapToGetServicesForCalendarResp(services))

	return nil
}

type getCustomersForCalendarResp struct {
	CustomerId  uuid.UUID  `json:"customer_id"`
	FirstName   string     `json:"first_name"`
	LastName    string     `json:"last_name"`
	Email       *string    `json:"email"`
	PhoneNumber *string    `json:"phone_number"`
	BirthDay    *time.Time `json:"birthday"`
	IsDummy     bool       `json:"is_dummy"`
	LastVisited *time.Time `json:"last_visited"`
	AvatarUrl   *string    `json:"avatar_url"`
}

func (h *Handler) GetCustomersForCalendar(w http.ResponseWriter, r *http.Request) error {
	customers, err := h.customerServ.GetCustomersForCalendar(r.Context())
	if err != nil {
		return customerServ.ErrStatus.Resolve(err, "GetCustomersForCalendar")
	}

	httputil.Success(w, http.StatusOK, mapToGetCustomersForCalendarResp(customers))

	return nil
}

type getCalendarEventsResp struct {
	Bookings     []bookingForCalendar `json:"bookings"`
	BlockedTimes []blockedTime        `json:"blocked_times"`
}

type bookingForCalendar struct {
	ID              int                             `json:"id"`
	BookingType     types.BookingType               `json:"booking_type"`
	BookingStatus   types.BookingStatus             `json:"booking_status"`
	FromDate        time.Time                       `json:"from_date"`
	ToDate          time.Time                       `json:"to_date"`
	IsRecurring     bool                            `json:"is_recurring"`
	Duration        int                             `json:"duration"`
	MerchantNote    *string                         `json:"merchant_note"`
	EmployeeId      *int                            `json:"employee_id"`
	IsUnassigned    bool                            `json:"is_unassigned"`
	ServiceId       *int                            `json:"service_id"`
	ServiceName     string                          `json:"service_name"`
	ServiceColor    *string                         `json:"service_color"`
	MaxParticipants int                             `json:"max_participants"`
	PricePerPerson  currencyx.FormattedPrice        `json:"price_per_person"`
	PriceType       types.PriceType                 `json:"price_type"`
	Participants    []bookingParticipantForCalendar `json:"participants"`
	Phases          []bookingPhaseForCalendar       `json:"phases"`
}

type bookingPhaseForCalendar struct {
	Duration  int                    `json:"duration"`
	PhaseType types.ServicePhaseType `json:"phase_type"`
}

type bookingParticipantForCalendar struct {
	Id           int                 `json:"id"`
	CustomerId   uuid.UUID           `json:"customer_id"`
	FirstName    *string             `json:"first_name"`
	LastName     *string             `json:"last_name"`
	CustomerNote *string             `json:"customer_note"`
	Status       types.BookingStatus `json:"status"`
	AvatarUrl    *string             `json:"avatar_url"`
}

type blockedTime struct {
	ID                int        `json:"id"`
	EmployeeIds       []int      `json:"employee_ids"`
	IsUnassigned      bool       `json:"is_unassigned"`
	Name              string     `json:"name"`
	FromDate          *time.Time `json:"from_date"`
	ToDate            *time.Time `json:"to_date"`
	BlockedDay        *string    `json:"blocked_day"`
	IsAllDay          bool       `json:"is_all_day"`
	Icon              *string    `json:"icon"`
	BlockedTimeTypeId *int       `json:"blocked_time_type_id"`
}

const maxCalendarRange = 7 * 24 * time.Hour

func (h *Handler) GetCalendarEvents(w http.ResponseWriter, r *http.Request) error {
	startDate, err := time.Parse(time.DateOnly, r.URL.Query().Get("start"))
	if err != nil {
		return validate.NewError("invalid calendar start date")
	}

	endDate, err := time.Parse(time.DateOnly, r.URL.Query().Get("end"))
	if err != nil {
		return validate.NewError("invalid calendar end date")
	}

	if !endDate.After(startDate) {
		return validate.NewError("calendar end date must be after start date")
	}

	if endDate.Sub(startDate) > maxCalendarRange {
		return validate.NewError("calendar date range must not exceed 7 days")
	}

	timezone, err := time.LoadLocation(r.URL.Query().Get("time_zone"))
	if err != nil {
		return validate.NewError("invalid calendar time zone")
	}

	bookings, err := h.service.GetCalendarEvents(r.Context(), startDate, endDate, timezone)
	if err != nil {
		return merchantServ.ErrStatus.Resolve(err, "GetCalendarEvents")
	}

	httputil.Success(w, http.StatusOK, mapToGetCalendarEventsResp(bookings))

	return nil
}

const calendarStateCookie = "calendar-oauth-state"

var calendarCookieScope = oauthutil.CookieScope{Path: "/api/v1/integrations/google/calendar/callback"}

func (h *Handler) GoogleCalendar(w http.ResponseWriter, r *http.Request) error {
	result, err := h.extcalendarServ.GoogleCalendar(r.Context())
	if err != nil {
		return externalcalendarServ.ErrStatus.Resolve(err, "GoogleCalendar")
	}

	oauthutil.SetCookie(w, calendarCookieScope, calendarStateCookie, result.State)

	http.Redirect(w, r, result.Url, http.StatusTemporaryRedirect)

	return nil
}

type createUploadReq struct {
	ContentType string `json:"content_type" validate:"required,eq=image/jpeg|eq=image/png|eq=image/webp"`
	Size        int64  `json:"size" validate:"required,min=1"`
}

type uploadResp struct {
	ImageId   uuid.UUID         `json:"image_id"`
	UploadUrl string            `json:"upload_url"`
	Method    string            `json:"method"`
	Headers   map[string]string `json:"headers"`
	ExpiresAt time.Time         `json:"expires_at"`
}

func (h *Handler) CreateLogoUpload(w http.ResponseWriter, r *http.Request) error {
	var req createUploadReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	upload, err := h.mediaServ.CreateMerchantLogoUpload(r.Context(), mapToUploadInput(req))
	if err != nil {
		return mediaServ.ErrStatus.Resolve(err, "CreateLogoUpload")
	}

	httputil.Success(w, http.StatusCreated, mapToUploadResp(upload))

	return nil
}

func (h *Handler) RemoveLogo(w http.ResponseWriter, r *http.Request) error {
	err := h.mediaServ.RemoveMerchantLogo(r.Context())
	if err != nil {
		return mediaServ.ErrStatus.Resolve(err, "RemoveLogo")
	}

	w.WriteHeader(http.StatusNoContent)

	return nil
}

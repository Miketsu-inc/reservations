package dashboard

import (
	"net/http"
	"strconv"

	"github.com/miketsu-inc/reservations/backend/internal/api/middleware"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	blockedtimeServ "github.com/miketsu-inc/reservations/backend/internal/service/blockedtime"
	bookingServ "github.com/miketsu-inc/reservations/backend/internal/service/booking"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
	"github.com/miketsu-inc/reservations/backend/pkg/validate"
)

type Handler struct {
	bookingServ     *bookingServ.Service
	blockedTimeServ *blockedtimeServ.Service
	middleware      *middleware.Manager
}

func NewHandler(booking *bookingServ.Service, blockedTime *blockedtimeServ.Service, m *middleware.Manager) *Handler {
	return &Handler{bookingServ: booking, blockedTimeServ: blockedTime, middleware: m}
}

func (h *Handler) Routes() *httputil.Router {
	r := httputil.NewRouter()

	r.UseFunc(h.middleware.RequirePermission(permission.ViewDashboard))

	r.Get("/overview", h.GetOverview)
	r.Get("/time-off", h.GetTimeOff)

	return r
}

type totalsResp struct {
	Bookings         int                       `json:"bookings"`
	Cancellations    int                       `json:"cancellations"`
	NoShows          int                       `json:"no_shows"`
	NewCustomers     int                       `json:"new_customers"`
	Revenue          *float64                  `json:"revenue,omitempty"`
	FormattedRevenue *currencyx.FormattedPrice `json:"formatted_revenue,omitempty"`
	BookedMinutes    int                       `json:"booked_minutes"`
	CapacityMinutes  int                       `json:"capacity_minutes"`
}

type dayResp struct {
	Date string `json:"date"`
	Open bool   `json:"open"`
	totalsResp
}

type memberResp struct {
	Id               int                       `json:"id"`
	FirstName        *string                   `json:"first_name"`
	LastName         *string                   `json:"last_name"`
	Role             types.EmployeeRole        `json:"role"`
	AwayToday        bool                      `json:"away_today"`
	Bookings         int                       `json:"bookings"`
	NoShows          int                       `json:"no_shows"`
	FormattedRevenue *currencyx.FormattedPrice `json:"formatted_revenue,omitempty"`
	BookedMinutes    int                       `json:"booked_minutes"`
	CapacityMinutes  int                       `json:"capacity_minutes"`
}

type overviewResp struct {
	PeriodStart  string       `json:"period_start"`
	PeriodEnd    string       `json:"period_end"`
	CurrencyCode string       `json:"currency_code"`
	ShowRevenue  bool         `json:"show_revenue"`
	Current      totalsResp   `json:"current"`
	Previous     totalsResp   `json:"previous"`
	Days         []dayResp    `json:"days"`
	Team         []memberResp `json:"team"`
}

func (h *Handler) GetOverview(w http.ResponseWriter, r *http.Request) error {
	period, err := strconv.Atoi(r.URL.Query().Get("period"))
	if err != nil || (period != 7 && period != 30) {
		return validate.NewError("period must be either 7 or 30")
	}

	stats, err := h.bookingServ.GetStatistics(r.Context(), period)
	if err != nil {
		return bookingServ.ErrStatus.Resolve(err, "GetStatistics")
	}

	resp, err := mapToOverviewResp(stats)
	if err != nil {
		return err
	}

	httputil.Success(w, http.StatusOK, resp)

	return nil
}

type timeOffResp struct {
	EmployeeId int     `json:"employee_id"`
	FirstName  *string `json:"first_name"`
	LastName   *string `json:"last_name"`
	Reason     string  `json:"reason"`
	Day        string  `json:"day"`
}

func (h *Handler) GetTimeOff(w http.ResponseWriter, r *http.Request) error {
	entries, err := h.blockedTimeServ.GetUpcomingTimeOff(r.Context())
	if err != nil {
		return blockedtimeServ.ErrStatus.Resolve(err, "GetUpcomingTimeOff")
	}

	httputil.Success(w, http.StatusOK, mapToTimeOffResp(entries))

	return nil
}

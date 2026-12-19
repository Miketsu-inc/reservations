package dashboard

import (
	"net/http"
	"strconv"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/api/middleware"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	blockedtimeServ "github.com/miketsu-inc/reservations/backend/internal/service/blockedtime"
	bookingServ "github.com/miketsu-inc/reservations/backend/internal/service/booking"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
	"github.com/miketsu-inc/reservations/backend/pkg/validate"
)

// The dashboard has no logic of its own, it gathers what other services
// already know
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
	Bookings        int      `json:"bookings"`
	Cancellations   int      `json:"cancellations"`
	NoShows         int      `json:"no_shows"`
	NewCustomers    int      `json:"new_customers"`
	Revenue         *float64 `json:"revenue,omitempty"`
	BookedMinutes   int      `json:"booked_minutes"`
	CapacityMinutes int      `json:"capacity_minutes"`
}

type dayResp struct {
	Date string `json:"date"`
	Open bool   `json:"open"`
	totalsResp
}

type memberResp struct {
	Id              int                `json:"id"`
	FirstName       string             `json:"first_name"`
	LastName        string             `json:"last_name"`
	Role            types.EmployeeRole `json:"role"`
	AwayToday       bool               `json:"away_today"`
	Bookings        int                `json:"bookings"`
	NoShows         int                `json:"no_shows"`
	Revenue         *float64           `json:"revenue,omitempty"`
	BookedMinutes   int                `json:"booked_minutes"`
	CapacityMinutes int                `json:"capacity_minutes"`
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

	httputil.Success(w, http.StatusOK, mapToOverviewResp(stats))

	return nil
}

type timeOffResp struct {
	EmployeeId int    `json:"employee_id"`
	FirstName  string `json:"first_name"`
	LastName   string `json:"last_name"`
	Reason     string `json:"reason"`
	Start      string `json:"start"`
	End        string `json:"end"`
	Days       int    `json:"days"`
}

func (h *Handler) GetTimeOff(w http.ResponseWriter, r *http.Request) error {
	entries, err := h.blockedTimeServ.GetUpcomingTimeOff(r.Context())
	if err != nil {
		return blockedtimeServ.ErrStatus.Resolve(err, "GetUpcomingTimeOff")
	}

	resp := make([]timeOffResp, len(entries))
	for i, entry := range entries {
		resp[i] = timeOffResp{
			EmployeeId: entry.EmployeeId,
			FirstName:  entry.FirstName,
			LastName:   entry.LastName,
			Reason:     entry.Reason,
			Start:      entry.Start.Format(time.DateOnly),
			End:        entry.End.Format(time.DateOnly),
			Days:       entry.Days,
		}
	}

	httputil.Success(w, http.StatusOK, resp)

	return nil
}

func mapToTotalsResp(in bookingServ.StatisticsTotals, showRevenue bool) totalsResp {
	resp := totalsResp{
		Bookings:        in.Bookings,
		Cancellations:   in.Cancellations,
		NoShows:         in.NoShows,
		NewCustomers:    in.NewCustomers,
		BookedMinutes:   in.BookedMinutes,
		CapacityMinutes: in.CapacityMinutes,
	}
	if showRevenue {
		revenue := in.Revenue
		resp.Revenue = &revenue
	}
	return resp
}

func mapToOverviewResp(in bookingServ.Statistics) overviewResp {
	days := make([]dayResp, len(in.Days))
	for i, day := range in.Days {
		days[i] = dayResp{
			Date:       day.Date.Format(time.DateOnly),
			Open:       day.Open,
			totalsResp: mapToTotalsResp(day.StatisticsTotals, in.ShowRevenue),
		}
	}

	team := make([]memberResp, len(in.Team))
	for i, member := range in.Team {
		team[i] = memberResp{
			Id:              member.Id,
			FirstName:       member.FirstName,
			LastName:        member.LastName,
			Role:            member.Role,
			AwayToday:       member.AwayToday,
			Bookings:        member.Bookings,
			NoShows:         member.NoShows,
			BookedMinutes:   member.BookedMinutes,
			CapacityMinutes: member.CapacityMinutes,
		}
		if in.ShowRevenue {
			revenue := member.Revenue
			team[i].Revenue = &revenue
		}
	}

	return overviewResp{
		PeriodStart:  in.PeriodStart.Format(time.DateOnly),
		PeriodEnd:    in.PeriodEnd.Format(time.DateOnly),
		CurrencyCode: in.CurrencyCode,
		ShowRevenue:  in.ShowRevenue,
		Current:      mapToTotalsResp(in.Current, in.ShowRevenue),
		Previous:     mapToTotalsResp(in.Previous, in.ShowRevenue),
		Days:         days,
		Team:         team,
	}
}

package dashboard

import (
	"net/http"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	dashboardServ "github.com/miketsu-inc/reservations/backend/internal/service/dashboard"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
	"github.com/miketsu-inc/reservations/backend/pkg/validate"
)

type Handler struct {
	service    *dashboardServ.Service
	middleware *middleware.Manager
}

func NewHandler(s *dashboardServ.Service, m *middleware.Manager) *Handler {
	return &Handler{service: s, middleware: m}
}

func (h *Handler) Routes() *httputil.Router {
	r := httputil.NewRouter()

	r.UseFunc(h.middleware.RequirePermission(permission.ViewDashboard))

	r.Get("/overview", h.GetOverview)
	r.Get("/time-off", h.GetTimeOff)
	r.Get("/customers-due-back", h.GetCustomersDueBack)
	r.Get("/setup", h.GetSetupProgress)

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

type reviewCountsResp struct {
	New       int `json:"new"`
	Unreplied int `json:"unreplied"`
}

type overviewResp struct {
	PeriodStart  string           `json:"period_start"`
	PeriodEnd    string           `json:"period_end"`
	CurrencyCode string           `json:"currency_code"`
	ShowRevenue  bool             `json:"show_revenue"`
	Current      totalsResp       `json:"current"`
	Previous     totalsResp       `json:"previous"`
	Days         []dayResp        `json:"days"`
	Team         []memberResp     `json:"team"`
	Reviews      reviewCountsResp `json:"reviews"`
}

func (h *Handler) GetOverview(w http.ResponseWriter, r *http.Request) error {
	period, err := strconv.Atoi(r.URL.Query().Get("period"))
	if err != nil || (period != 7 && period != 30) {
		return validate.NewError("period must be either 7 or 30")
	}

	overview, err := h.service.GetOverview(r.Context(), period)
	if err != nil {
		return dashboardServ.ErrStatus.Resolve(err, "GetOverview")
	}

	httputil.Success(w, http.StatusOK, mapToOverviewResp(overview))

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
	entries, err := h.service.GetTimeOff(r.Context())
	if err != nil {
		return dashboardServ.ErrStatus.Resolve(err, "GetTimeOff")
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

type customerDueBackResp struct {
	CustomerId      uuid.UUID `json:"customer_id"`
	FirstName       string    `json:"first_name"`
	LastName        string    `json:"last_name"`
	LastVisit       time.Time `json:"last_visit"`
	LastServiceName string    `json:"last_service_name"`
	UsualGapDays    int       `json:"usual_gap_days"`
	Visits          int       `json:"visits"`
}

func (h *Handler) GetCustomersDueBack(w http.ResponseWriter, r *http.Request) error {
	customers, err := h.service.GetCustomersDueBack(r.Context())
	if err != nil {
		return dashboardServ.ErrStatus.Resolve(err, "GetCustomersDueBack")
	}

	resp := make([]customerDueBackResp, len(customers))
	for i, customer := range customers {
		resp[i] = customerDueBackResp(customer)
	}

	httputil.Success(w, http.StatusOK, resp)

	return nil
}

type setupProgressResp struct {
	HasServices      bool `json:"has_services"`
	HasBusinessHours bool `json:"has_business_hours"`
	HasTeam          bool `json:"has_team"`
	HasBookings      bool `json:"has_bookings"`
}

func (h *Handler) GetSetupProgress(w http.ResponseWriter, r *http.Request) error {
	progress, err := h.service.GetSetupProgress(r.Context())
	if err != nil {
		return dashboardServ.ErrStatus.Resolve(err, "GetSetupProgress")
	}

	httputil.Success(w, http.StatusOK, setupProgressResp(progress))

	return nil
}

func mapToTotalsResp(in dashboardServ.Totals, showRevenue bool) totalsResp {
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

func mapToOverviewResp(in dashboardServ.Overview) overviewResp {
	days := make([]dayResp, len(in.Days))
	for i, day := range in.Days {
		days[i] = dayResp{
			Date:       day.Date.Format(time.DateOnly),
			Open:       day.Open,
			totalsResp: mapToTotalsResp(day.Totals, in.ShowRevenue),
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
		Reviews:      reviewCountsResp(in.Reviews),
	}
}

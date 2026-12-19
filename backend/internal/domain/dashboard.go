package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/types"
)

type DashboardRepository interface {
	// Bookings starting in [from, to), cancelled ones included
	GetDashboardBookings(ctx context.Context, merchantId uuid.UUID, from, to time.Time) ([]DashboardBooking, error)
	// When each customer whose first visit falls in [from, to) first came
	GetFirstVisits(ctx context.Context, merchantId uuid.UUID, from, to time.Time) ([]time.Time, error)
	GetDashboardEmployees(ctx context.Context, merchantId uuid.UUID) ([]DashboardEmployee, error)
	// Active employees' blocked times touching the local days in [fromDay, toDay]
	GetDashboardBlockedTimes(ctx context.Context, merchantId uuid.UUID, fromDay, toDay time.Time, from, to time.Time) ([]DashboardBlockedTime, error)
	GetDashboardReviewCounts(ctx context.Context, merchantId uuid.UUID, since time.Time) (DashboardReviewCounts, error)
	GetCustomersDueBack(ctx context.Context, merchantId uuid.UUID, now time.Time, limit int) ([]CustomerDueBack, error)
	GetSetupProgress(ctx context.Context, merchantId uuid.UUID, locationId int) (SetupProgress, error)
}

type DashboardBooking struct {
	EmployeeId   *int      `db:"employee_id"`
	FromDate     time.Time `db:"from_date"`
	ToDate       time.Time `db:"to_date"`
	TotalPrice   float64   `db:"total_price"`
	CurrencyCode string    `db:"currency_code"`
	Cancelled    bool      `db:"cancelled"`
	NoShow       bool      `db:"no_show"`
}

type DashboardEmployee struct {
	Id        int                `db:"id"`
	Role      types.EmployeeRole `db:"role"`
	FirstName string             `db:"first_name"`
	LastName  string             `db:"last_name"`
}

type DashboardBlockedTime struct {
	EmployeeId int        `db:"employee_id"`
	Reason     string     `db:"reason"`
	IsAllDay   bool       `db:"is_all_day"`
	BlockedDay *time.Time `db:"blocked_day"`
	FromDate   *time.Time `db:"from_date"`
	ToDate     *time.Time `db:"to_date"`
}

type DashboardReviewCounts struct {
	New       int `db:"new"`
	Unreplied int `db:"unreplied"`
}

type CustomerDueBack struct {
	CustomerId      uuid.UUID `db:"customer_id"`
	FirstName       string    `db:"first_name"`
	LastName        string    `db:"last_name"`
	LastVisit       time.Time `db:"last_visit"`
	LastServiceName string    `db:"last_service_name"`
	UsualGapDays    int       `db:"usual_gap_days"`
	Visits          int       `db:"visits"`
}

type SetupProgress struct {
	HasServices      bool `db:"has_services"`
	HasBusinessHours bool `db:"has_business_hours"`
	HasTeam          bool `db:"has_team"`
	HasBookings      bool `db:"has_bookings"`
}

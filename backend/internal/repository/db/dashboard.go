package db

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type dashboardRepository struct {
	db db.DBTX
}

func NewDashboardRepository(db db.DBTX) domain.DashboardRepository {
	return &dashboardRepository{db: db}
}

// A booking counts as cancelled or a no-show when the booking itself is, or
// when its participants are, which covers customers cancelling their spot
func (r *dashboardRepository) GetDashboardBookings(ctx context.Context, merchantId uuid.UUID, from, to time.Time) ([]domain.DashboardBooking, error) {
	query := `
	select b.employee_id, b.from_date, b.to_date, b.total_price::float8 as total_price, b.currency_code,
		(b.status = 'cancelled' or coalesce(p.all_cancelled, false)) as cancelled,
		(b.status = 'no-show' or coalesce(p.all_no_show, false)) as no_show
	from "Booking" b
	left join lateral (
		select bool_and(bp.status = 'cancelled') as all_cancelled,
			bool_and(bp.status = 'no-show') as all_no_show
		from "BookingParticipant" bp
		where bp.booking_id = b.id
	) p on true
	where b.merchant_id = $1 and b.from_date >= $2 and b.from_date < $3
	`

	rows, _ := r.db.Query(ctx, query, merchantId, from, to)
	bookings, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.DashboardBooking])
	if err != nil {
		return nil, fmt.Errorf("GetDashboardBookings: %w", err)
	}

	return bookings, nil
}

func (r *dashboardRepository) GetFirstVisits(ctx context.Context, merchantId uuid.UUID, from, to time.Time) ([]time.Time, error) {
	query := `
	select min(b.from_date) as first_visit
	from "BookingParticipant" bp
	join "Booking" b on b.id = bp.booking_id
	where bp.merchant_id = $1 and bp.customer_id is not null
		and b.status <> 'cancelled' and bp.status <> 'cancelled'
	group by bp.customer_id
	having min(b.from_date) >= $2 and min(b.from_date) < $3
	`

	rows, _ := r.db.Query(ctx, query, merchantId, from, to)
	visits, err := pgx.CollectRows(rows, pgx.RowTo[time.Time])
	if err != nil {
		return nil, fmt.Errorf("GetFirstVisits: %w", err)
	}

	return visits, nil
}

func (r *dashboardRepository) GetDashboardEmployees(ctx context.Context, merchantId uuid.UUID) ([]domain.DashboardEmployee, error) {
	query := `
	select e.id, e.role,
		coalesce(e.first_name, u.first_name, '') as first_name,
		coalesce(e.last_name, u.last_name, '') as last_name
	from "Employee" e
	left join "User" u on u.id = e.user_id
	where e.merchant_id = $1 and e.is_active
	order by case e.role when 'owner' then 0 when 'admin' then 1 else 2 end, e.id
	`

	rows, _ := r.db.Query(ctx, query, merchantId)
	employees, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.DashboardEmployee])
	if err != nil {
		return nil, fmt.Errorf("GetDashboardEmployees: %w", err)
	}

	return employees, nil
}

func (r *dashboardRepository) GetDashboardBlockedTimes(ctx context.Context, merchantId uuid.UUID, fromDay, toDay time.Time, from, to time.Time) ([]domain.DashboardBlockedTime, error) {
	query := `
	select ebt.employee_id, coalesce(btt.name, bt.name) as reason, bt.is_all_day,
		bt.blocked_day, bt.from_date, bt.to_date
	from "BlockedTime" bt
	join "EmployeeBlockedTime" ebt on ebt.blocked_time_id = bt.id
	join "Employee" e on e.id = ebt.employee_id and e.is_active
	left join "BlockedTimeType" btt on btt.id = bt.blocked_time_type_id
	where bt.merchant_id = $1 and (
		(bt.is_all_day and bt.blocked_day between $2::date and $3::date)
		or (not bt.is_all_day and bt.from_date < $5 and bt.to_date > $4)
	)
	order by ebt.employee_id, coalesce(bt.blocked_day, bt.from_date::date), bt.from_date
	`

	rows, _ := r.db.Query(ctx, query, merchantId, fromDay, toDay, from, to)
	blockedTimes, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.DashboardBlockedTime])
	if err != nil {
		return nil, fmt.Errorf("GetDashboardBlockedTimes: %w", err)
	}

	return blockedTimes, nil
}

func (r *dashboardRepository) GetDashboardReviewCounts(ctx context.Context, merchantId uuid.UUID, since time.Time) (domain.DashboardReviewCounts, error) {
	query := `
	select count(*) filter (where r.created_at >= $2)::int as new,
		count(*) filter (where rr.review_id is null)::int as unreplied
	from "Review" r
	left join "ReviewReply" rr on rr.review_id = r.id
	where r.merchant_id = $1 and r.status <> 'removed'
	`

	rows, _ := r.db.Query(ctx, query, merchantId, since)
	counts, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.DashboardReviewCounts])
	if err != nil {
		return domain.DashboardReviewCounts{}, fmt.Errorf("GetDashboardReviewCounts: %w", err)
	}

	return counts, nil
}

// Regulars with at least three visits whose usual gap between visits has
// clearly passed since the last one, and who have nothing booked yet.
// Customers gone for over a year are left out, they are unlikely to return.
func (r *dashboardRepository) GetCustomersDueBack(ctx context.Context, merchantId uuid.UUID, now time.Time, limit int) ([]domain.CustomerDueBack, error) {
	query := `
	with visits as (
		select bp.customer_id, b.from_date, b.service_name,
			row_number() over (partition by bp.customer_id order by b.from_date desc) as recency
		from "BookingParticipant" bp
		join "Booking" b on b.id = bp.booking_id
		where bp.merchant_id = $1 and bp.customer_id is not null and b.from_date < $2
			and b.status not in ('cancelled', 'no-show') and bp.status not in ('cancelled', 'no-show')
	),
	regulars as (
		select customer_id, count(*)::int as visits, max(from_date) as last_visit,
			extract(epoch from max(from_date) - min(from_date)) / (count(*) - 1) / 86400 as usual_gap
		from visits
		group by customer_id
		having count(*) >= 3
	)
	select c.id as customer_id,
		coalesce(c.first_name, u.first_name, '') as first_name,
		coalesce(c.last_name, u.last_name, '') as last_name,
		rg.last_visit, v.service_name as last_service_name,
		round(rg.usual_gap)::int as usual_gap_days, rg.visits
	from regulars rg
	join "Customer" c on c.id = rg.customer_id and not c.is_blacklisted
	left join "User" u on u.id = c.user_id
	join visits v on v.customer_id = rg.customer_id and v.recency = 1
	where rg.usual_gap >= 7
		and extract(epoch from $2 - rg.last_visit) / 86400 > rg.usual_gap * 1.25
		and rg.last_visit > $2 - interval '365 days'
		and not exists (
			select 1
			from "BookingParticipant" bp
			join "Booking" b on b.id = bp.booking_id
			where bp.customer_id = rg.customer_id and b.from_date >= $2
				and b.status <> 'cancelled' and bp.status <> 'cancelled'
		)
	order by extract(epoch from $2 - rg.last_visit) / 86400 / rg.usual_gap desc
	limit $3
	`

	rows, _ := r.db.Query(ctx, query, merchantId, now, limit)
	customers, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.CustomerDueBack])
	if err != nil {
		return nil, fmt.Errorf("GetCustomersDueBack: %w", err)
	}

	return customers, nil
}

func (r *dashboardRepository) GetSetupProgress(ctx context.Context, merchantId uuid.UUID, locationId int) (domain.SetupProgress, error) {
	query := `
	select
		exists (select 1 from "Service" where merchant_id = $1 and is_active) as has_services,
		exists (select 1 from "BusinessHours" where location_id = $2) as has_business_hours,
		(
			(select count(*) from "Employee" where merchant_id = $1 and is_active) > 1
			or exists (select 1 from "EmployeeInvitation" where merchant_id = $1 and status = 'pending')
		) as has_team,
		exists (select 1 from "Booking" where merchant_id = $1) as has_bookings
	`

	rows, _ := r.db.Query(ctx, query, merchantId, locationId)
	progress, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.SetupProgress])
	if err != nil {
		return domain.SetupProgress{}, fmt.Errorf("GetSetupProgress: %w", err)
	}

	return progress, nil
}

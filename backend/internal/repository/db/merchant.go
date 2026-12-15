package db

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strconv"
	"time"

	"github.com/bojanz/currency"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/internal/utils"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type merchantRepository struct {
	db db.DBTX
}

func NewMerchantRepository(db db.DBTX) domain.MerchantRepository {
	return &merchantRepository{db: db}
}

func (r *merchantRepository) WithTx(tx db.DBTX) domain.MerchantRepository {
	return &merchantRepository{db: tx}
}

func (r *merchantRepository) NewMerchant(ctx context.Context, userId uuid.UUID, merchant domain.Merchant) error {
	newMerchantQuery := `
	insert into "Merchant" (ID, name, url_name, contact_email, introduction, announcement, about_us,
		payment_info, timezone, currency_code, subscription_tier)
	values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
	`

	_, err := r.db.Exec(ctx, newMerchantQuery, merchant.Id, merchant.Name, merchant.UrlName, merchant.ContactEmail,
		merchant.Introduction, merchant.Announcement, merchant.AboutUs, merchant.PaymentInfo,
		merchant.Timezone, merchant.CurrencyCode, merchant.SubscriptionTier)
	if err != nil {
		return fmt.Errorf("NewMerchant: %w", err)
	}

	return nil
}

func (r *merchantRepository) DeleteMerchant(ctx context.Context, employeeId int, merchantId uuid.UUID) error {
	query := `
	delete from "Merchant" m
	using "Employee" e
	where e.id = $1 and e.role = 'owner' and e.merchant_id = m.id and m.id = $2
	`

	_, err := r.db.Exec(ctx, query, employeeId, merchantId)
	if err != nil {
		return fmt.Errorf("DeleteMerchant: %w", err)
	}

	return nil
}

func (r *merchantRepository) ChangeMerchantNameAndURL(ctx context.Context, merchantId uuid.UUID, MerchantName, urlName string) error {
	query := `
	update "Merchant"
	set name = $2, url_name = $3, updated_at = now()
	where id = $1`

	_, err := r.db.Exec(ctx, query, merchantId, MerchantName, urlName)
	if err != nil {
		return fmt.Errorf("ChangeMerchantNameAndURL: %w", err)
	}

	return nil
}

func (r *merchantRepository) UpdateMerchantProfileSettings(ctx context.Context, merchantId uuid.UUID, settings domain.MerchantProfileSettings) error {
	query := `
	update "Merchant"
	set introduction = $2, announcement = $3, about_us = $4, payment_info = $5, currency_code = $6, updated_at = now()
	where id = $1;`

	_, err := r.db.Exec(ctx, query, merchantId, settings.Introduction, settings.Announcement, settings.AboutUs,
		settings.PaymentInfo, settings.CurrencyCode)
	if err != nil {
		return fmt.Errorf("UpdateMerchantProfileSettings: %w", err)
	}

	return nil
}

func (r *merchantRepository) UpdateSchedulingSettings(ctx context.Context, merchantId uuid.UUID, settings domain.SchedulingSettings) error {
	query := `
	update "Merchant"
	set cancel_deadline = $2, booking_window_min = $3, booking_window_max = $4, buffer_time = $5, approval_policy = $6, updated_at = now()
	where id = $1;`

	_, err := r.db.Exec(ctx, query, merchantId, settings.CancelDeadline, settings.BookingWindowMin,
		settings.BookingWindowMax, settings.BufferTime, settings.ApprovalPolicy)
	if err != nil {
		return fmt.Errorf("UpdateSchedulingSettings: %w", err)
	}

	return nil
}

func (r *merchantRepository) UpdatePrices(ctx context.Context, merchantId uuid.UUID, prices []domain.PriceUpdate) error {
	query := `
	with changes as (
		select c.service_id, c.employee_id, c.old_price::numeric as old_price, c.new_price::numeric as new_price
		from unnest($2::bigint[], $3::bigint[], $4::text[], $5::text[]) as c(service_id, employee_id, old_price, new_price)
	), services as (
		update "Service" s
		set price_per_person = c.new_price, updated_at = now()
		from changes c
		where s.merchant_id = $1 and s.id = c.service_id and c.employee_id is null and s.price_per_person = c.old_price
	)
	update "EmployeeService" es
	set price_per_person = c.new_price, updated_at = now()
	from changes c
	where es.merchant_id = $1 and es.service_id = c.service_id and es.employee_id = c.employee_id and es.price_per_person = c.old_price`

	serviceIds := make([]int, len(prices))
	employeeIds := make([]*int, len(prices))
	oldPrices := make([]string, len(prices))
	newPrices := make([]string, len(prices))
	for i, p := range prices {
		serviceIds[i] = p.ServiceId
		employeeIds[i] = p.EmployeeId
		oldPrices[i] = p.OldPrice
		newPrices[i] = p.NewPrice
	}

	_, err := r.db.Exec(ctx, query, merchantId, serviceIds, employeeIds, oldPrices, newPrices)
	if err != nil {
		return fmt.Errorf("UpdatePrices: %w", err)
	}

	return nil
}

func (r *merchantRepository) GetPricesForCurrencyChange(ctx context.Context, merchantId uuid.UUID) ([]domain.CurrencyChangePrice, error) {
	query := `
	with services as (
		select s.id, s.name, s.price_type, s.price_per_person, s.sequence, sc.sequence as category_sequence, sc.name as category_name
		from "Service" s
		left join "ServiceCategory" sc on sc.id = s.category_id
		where s.merchant_id = $1
	), prices as (
		select s.id as service_id, null::bigint as employee_id, s.price_per_person as price
		from services s
		where s.price_per_person is not null and s.price_type <> 'free'

		union all

		select es.service_id, es.employee_id, es.price_per_person
		from "EmployeeService" es
		join services s on s.id = es.service_id
		where es.merchant_id = $1 and es.price_per_person is not null and coalesce(es.price_type, s.price_type) <> 'free'
	)
	select s.id as service_id, s.name as service_name, p.employee_id,
		coalesce(e.first_name, u.first_name, '') as first_name, coalesce(e.last_name, u.last_name, '') as last_name,
		coalesce(e.avatar_image_id, u.avatar_image_id) as avatar_image_id,
		p.price::text as price
	from prices p
	join services s on s.id = p.service_id
	left join "Employee" e on e.id = p.employee_id
	left join "User" u on u.id = e.user_id
	order by s.category_sequence nulls last, s.category_name, s.sequence, s.id, p.employee_id is not null, first_name, last_name`

	rows, _ := r.db.Query(ctx, query, merchantId)
	prices, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.CurrencyChangePrice])
	if err != nil {
		return nil, fmt.Errorf("GetPricesForCurrencyChange: %w", err)
	}

	return prices, nil
}

func (r *merchantRepository) GetMerchant(ctx context.Context, merchantId uuid.UUID) (domain.Merchant, error) {
	query := `
	select *
	from "Merchant"
	where id = $1
	`

	rows, _ := r.db.Query(ctx, query, merchantId)
	merchant, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.Merchant])
	if err != nil {
		return domain.Merchant{}, fmt.Errorf("GetMerchant: %w", err)
	}

	return merchant, nil
}

func (r *merchantRepository) IsMerchantUrlUnique(ctx context.Context, merchantUrl string) (bool, error) {
	query := `
	select 1 from "Merchant"
	where url_name = $1
	`

	var exists int
	err := r.db.QueryRow(ctx, query, merchantUrl).Scan(&exists)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return true, nil
		}
		return false, fmt.Errorf("IsMerchantUrlUnique: %w", err)
	}

	return false, nil
}

func (r *merchantRepository) GetMerchantIdByUrlName(ctx context.Context, UrlName string) (uuid.UUID, error) {
	query := `
	select id from "Merchant"
	where url_name = $1
	`

	var merchantId uuid.UUID
	err := r.db.QueryRow(ctx, query, UrlName).Scan(&merchantId)
	if err != nil {
		return uuid.Nil, fmt.Errorf("GetMerchantIdByUrlName: %w", err)
	}

	return merchantId, nil
}

func (r *merchantRepository) GetMerchantUrlName(ctx context.Context, merchantId uuid.UUID) (string, error) {
	query := `
	select url_name
	from "Merchant"
	where id = $1
	`

	var urlName string
	err := r.db.QueryRow(ctx, query, merchantId).Scan(&urlName)
	if err != nil {
		return "", fmt.Errorf("GetMerchantUrlName: %w", err)
	}

	return urlName, nil
}

func (r *merchantRepository) GetMerchantTimezone(ctx context.Context, merchantId uuid.UUID) (*time.Location, error) {
	query := `
	select timezone from "Merchant"
	where id = $1
	`

	var timzone string
	err := r.db.QueryRow(ctx, query, merchantId).Scan(&timzone)
	if err != nil {
		return nil, fmt.Errorf("GetMerchantTimezone: %w", err)
	}

	tz, err := time.LoadLocation(timzone)
	if err != nil {
		return nil, fmt.Errorf("GetMerchantTimezone: %w", err)
	}

	return tz, nil
}

func (r *merchantRepository) GetMerchantCurrency(ctx context.Context, merchantId uuid.UUID) (string, error) {
	query := `
	select currency_code from "Merchant" where id = $1
	`

	var curr string
	err := r.db.QueryRow(ctx, query, merchantId).Scan(&curr)
	if err != nil {
		return "", fmt.Errorf("GetMerchantCurrency: %w", err)
	}

	return curr, nil
}

func (r *merchantRepository) GetMerchantSubscriptionTier(ctx context.Context, merchantId uuid.UUID) (types.SubTier, error) {
	query := `
	select subscription_tier from "Merchant"
	where id = $1
	`

	var tier types.SubTier
	err := r.db.QueryRow(ctx, query, merchantId).Scan(&tier)
	if err != nil {
		return types.SubTier{}, fmt.Errorf("GetMerchantSubscriptionTier: %w", err)
	}

	return tier, nil
}

func (r *merchantRepository) GetAllMerchantInfo(ctx context.Context, merchantId uuid.UUID) (domain.MerchantInfo, error) {
	query := `
	select m.id, m.name, m.url_name, coalesce(l.contact_email, m.contact_email), l.phone_number, m.introduction, m.announcement, m.about_us, l.parking_info, m.payment_info, m.timezone, m.logo_image_id,
	l.id as location_id, l.country, l.country_code, l.region, l.city, l.postal_code, l.address, l.formatted_location, l.geo_point from "Merchant" m
	inner join lateral (
		select * from "Location"
		where merchant_id = m.id and is_active is true
		order by sequence, id
		limit 1
	) l on true
	where m.id = $1
	`

	var mi domain.MerchantInfo
	err := r.db.QueryRow(ctx, query, merchantId).Scan(&mi.Id, &mi.Name, &mi.UrlName, &mi.ContactEmail, &mi.PhoneNumber, &mi.Introduction, &mi.Announcement,
		&mi.AboutUs, &mi.ParkingInfo, &mi.PaymentInfo, &mi.Timezone, &mi.LogoImageId, &mi.LocationId, &mi.Country, &mi.CountryCode, &mi.Region,
		&mi.City, &mi.PostalCode, &mi.Address,
		&mi.FormattedLocation, &mi.GeoPoint)
	if err != nil {
		return domain.MerchantInfo{}, fmt.Errorf("GetAllMerchantInfo: %w", err)
	}

	businnessHours, err := r.GetBusinessHours(ctx, merchantId, mi.LocationId)
	if err != nil {
		return domain.MerchantInfo{}, fmt.Errorf("GetAllMerchantInfo/GetBusinessHours: %w", err)
	}

	mi.BusinessHours = businnessHours

	return mi, nil
}

func (r *merchantRepository) GetMerchantProfileSettings(ctx context.Context, merchantId uuid.UUID) (domain.MerchantProfileSettings, error) {
	query := `
	select m.introduction, m.announcement, m.about_us, l.parking_info, m.payment_info, m.currency_code, m.logo_image_id
	from "Merchant" m
	inner join lateral (
		select parking_info from "Location"
		where merchant_id = m.id and is_active is true
		order by sequence, id
		limit 1
	) l on true
	where m.id = $1
	`

	rows, _ := r.db.Query(ctx, query, merchantId)
	settings, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.MerchantProfileSettings])
	if err != nil {
		return domain.MerchantProfileSettings{}, fmt.Errorf("GetMerchantProfileSettings: %w", err)
	}

	return settings, nil
}

func (r *merchantRepository) GetSchedulingSettings(ctx context.Context, merchantId uuid.UUID) (domain.SchedulingSettings, error) {
	query := `
	select cancel_deadline, booking_window_min, booking_window_max, buffer_time, approval_policy
	from "Merchant"
	where id = $1
	`

	rows, _ := r.db.Query(ctx, query, merchantId)
	settings, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.SchedulingSettings])
	if err != nil {
		return domain.SchedulingSettings{}, fmt.Errorf("GetSchedulingSettings: %w", err)
	}

	return settings, nil
}

func (r *merchantRepository) GetBookingSettingsByMerchantAndService(ctx context.Context, merchantId uuid.UUID, serviceId int) (domain.MerchantBookingSettings, error) {
	query := `
	select coalesce(s.buffer_time, m.buffer_time) as buffer_time,
	       coalesce(s.booking_window_max, m.booking_window_max) as booking_window_max,
		   coalesce(s.booking_window_min, m.booking_window_min) as booking_window_min,
		   coalesce(s.approval_policy, m.approval_policy) as approval_policy
	from "Merchant" m
	join "Service" s on s.merchant_id = $1
	where m.id = $1 and s.id = $2`

	rows, _ := r.db.Query(ctx, query, merchantId, serviceId)
	mbs, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.MerchantBookingSettings])
	if err != nil {
		return domain.MerchantBookingSettings{}, fmt.Errorf("GetBookingSettingsByMerchantAndService: %w", err)
	}

	return mbs, nil
}

func (r *merchantRepository) GetMerchantSummary(ctx context.Context, merchantId uuid.UUID, locationId int) (domain.MerchantSummary, error) {
	query := `select m.name, l.formatted_location, m.logo_image_id from "Merchant" m
	inner join "Location" l on l.merchant_id = m.id and l.id = $2
	where m.id = $1`

	rows, _ := r.db.Query(ctx, query, merchantId, locationId)
	summary, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.MerchantSummary])
	if err != nil {
		return domain.MerchantSummary{}, fmt.Errorf("GetMerchantSummary: %w", err)
	}

	return summary, nil
}

func (r *merchantRepository) GetDashboardStats(ctx context.Context, merchantId uuid.UUID, employeeId *int, startDate, endDate, prevStartDate time.Time) (domain.DashboardStatistics, error) {
	query := `
	WITH participant as (
		SELECT
			booking_id,
			BOOL_OR(status = 'cancelled') as cancelled_by_user
		FROM "BookingParticipant"
		GROUP BY booking_id
	),
	base AS (
		SELECT
			to_date,
			total_price as price,
			currency_code as currency,
			EXTRACT(EPOCH FROM (to_date - from_date)) / 60 AS duration,
			COALESCE(bp.cancelled_by_user, FALSE) as cancelled_by_user,
			(b.status in ('cancelled')) as cancelled
		FROM "Booking" b
		left join participant bp on bp.booking_id = b.id
		WHERE merchant_id = $1 and ($6::bigint is null or b.employee_id = $6)
		order by b.id
	),
	current AS (
		SELECT
			SUM(price) FILTER (WHERE NOT cancelled) AS revenue,
			COUNT(*) FILTER (WHERE NOT cancelled) AS bookings,
			COUNT(*) FILTER (WHERE cancelled_by_user) AS cancellations,
			AVG(duration) FILTER (WHERE NOT cancelled) AS avg_duration
		FROM base
		WHERE to_date >= $2 AND to_date < $3
	),
	current_totals AS (
		SELECT
			COALESCE(SUM(revenue), 0) AS revenue_sum,
			COALESCE(SUM(bookings), 0) AS bookings,
			COALESCE(SUM(cancellations), 0) AS cancellations,
			COALESCE(CAST(AVG(avg_duration) AS INTEGER), 0) AS average_duration
		FROM current
	),
	previous AS (
		SELECT
			COALESCE(SUM(price) FILTER (WHERE NOT cancelled), 0) AS revenue_sum,
			COUNT(*) FILTER (WHERE NOT cancelled) AS bookings,
			COUNT(*) FILTER (WHERE cancelled_by_user) AS cancellations,
			CAST(AVG(duration) FILTER (WHERE NOT cancelled) AS INTEGER) AS average_duration
		FROM base
		WHERE to_date >= $4 AND to_date < $5
	),
	single_currency as (
		select currency
		from base
		group by currency
		order by count(*) desc, currency asc
		limit 1
	)
	SELECT
		ct.revenue_sum, p.revenue_sum,
		ct.bookings, p.bookings,
		ct.cancellations, p.cancellations,
		COALESCE(ct.average_duration, 0), COALESCE(p.average_duration, 0),
		sc.currency
	FROM current_totals ct
	cross join previous p
	cross join single_currency sc
	`

	var stats domain.DashboardStatistics

	var (
		currRevenue, prevRevenue             string
		currBookings, prevBookings           int
		currCancellations, prevCancellations int
		currAvgDuration, prevAvgDuration     int
		curr                                 string
	)

	err := r.db.QueryRow(ctx, query, merchantId, startDate, endDate, prevStartDate, startDate, employeeId).Scan(
		&currRevenue, &prevRevenue,
		&currBookings, &prevBookings,
		&currCancellations, &prevCancellations,
		&currAvgDuration, &prevAvgDuration,
		&curr,
	)
	if err != nil {
		if !errors.Is(err, pgx.ErrNoRows) {
			return domain.DashboardStatistics{}, fmt.Errorf("GetDashboardStats: %w", err)
		}
	}

	var formattedRevenue string

	// if no rows are returned
	if curr != "" {
		amount, err := currency.NewAmount(currRevenue, curr)
		if err != nil {
			return domain.DashboardStatistics{}, fmt.Errorf("GetDashboardStats: %w", err)
		}

		formattedRevenue, err = currencyx.Format(amount)
		if err != nil {
			return domain.DashboardStatistics{}, fmt.Errorf("GetDashboardStats: %w", err)
		}
	} else {
		formattedRevenue = "0"
	}

	stats.RevenueSum = formattedRevenue
	stats.Bookings = currBookings
	stats.Cancellations = currCancellations
	stats.AverageDuration = currAvgDuration

	stats.RevenueChange = utils.CalculatePercentChange(hundredths(prevRevenue), hundredths(currRevenue))
	stats.BookingsChange = utils.CalculatePercentChange(prevBookings, currBookings)
	stats.CancellationsChange = utils.CalculatePercentChange(prevCancellations, currCancellations) * -1
	stats.AverageDurationChange = utils.CalculatePercentChange(prevAvgDuration, currAvgDuration)

	return stats, nil
}

func hundredths(amount string) int {
	f, err := strconv.ParseFloat(amount, 64)
	if err != nil {
		return 0
	}

	return int(math.Round(f * 100))
}

// TODO: in the future only completed bookings should count towards revenue
// Time zone conversion is needed here because we group by day
func (r *merchantRepository) GetRevenueStats(ctx context.Context, merchantId uuid.UUID, employeeId *int, startDate, endDate time.Time, timezone *time.Location) ([]domain.RevenueStat, error) {
	query := `
	SELECT
		DATE(b.from_date AT TIME ZONE $4::text) AS day,
		ROW(SUM(b.total_price), b.currency_code) AS value
	FROM "Booking" b
	WHERE b.merchant_id = $1
		AND b.from_date >= $2
		AND b.from_date < $3
		AND b.status NOT IN ('cancelled')
		AND ($5::bigint IS NULL OR b.employee_id = $5)
	GROUP BY DATE(b.from_date AT TIME ZONE $4::text), b.currency_code
	ORDER BY day
	`

	rows, _ := r.db.Query(ctx, query, merchantId, startDate, endDate, timezone.String(), employeeId)
	revenue, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.RevenueStat])
	if err != nil {
		return []domain.RevenueStat{}, fmt.Errorf("GetRevenueStats: %w", err)
	}

	return revenue, nil
}

// Business hours ending at midnight are stored as 24:00 so that start_time < end_time holds,
// but represented as 00:00 in Go because time.Time cannot hold 24:00.
func (r *merchantRepository) NewBusinessHours(ctx context.Context, locationId int, businessHours domain.BusinessHours) error {
	query := `
	insert into "BusinessHours" (location_id, day_of_week, start_time, end_time)
    select $1, bh.day_of_week, bh.start_time, case when bh.end_time = '00:00' then '24:00'::time else bh.end_time end
    from unnest($2::int[], $3::time[], $4::time[]) as bh(day_of_week, start_time, end_time)
    on conflict (location_id, day_of_week, start_time, end_time) do nothing
	`

	days := make([]int, 0)
	startTimes := make([]time.Time, 0)
	endTimes := make([]time.Time, 0)

	for day, timeRanges := range businessHours {
		for _, ts := range timeRanges {
			if !ts.StartTime.IsZero() && !ts.EndTime.IsZero() {
				days = append(days, day)
				startTimes = append(startTimes, ts.StartTime)
				endTimes = append(endTimes, ts.EndTime)
			}
		}
	}

	_, err := r.db.Exec(ctx, query, locationId, days, startTimes, endTimes)
	if err != nil {
		return fmt.Errorf("NewBusinessHours: %w", err)
	}

	return nil
}

func (r *merchantRepository) DeleteOutdatedBusinessHours(ctx context.Context, locationId int, businessHours domain.BusinessHours) error {
	query := `
	delete from "BusinessHours"
    where location_id = $1
    and (day_of_week, start_time, end_time) not in (
        select bh.day_of_week, bh.start_time, case when bh.end_time = '00:00' then '24:00'::time else bh.end_time end
        from unnest($2::int[], $3::time[], $4::time[]) as bh(day_of_week, start_time, end_time)
    )
	`

	days := make([]int, 0)
	startTimes := make([]time.Time, 0)
	endTimes := make([]time.Time, 0)

	for day, timeRanges := range businessHours {
		for _, ts := range timeRanges {
			if !ts.StartTime.IsZero() && !ts.EndTime.IsZero() {
				days = append(days, day)
				startTimes = append(startTimes, ts.StartTime)
				endTimes = append(endTimes, ts.EndTime)
			}
		}
	}

	_, err := r.db.Exec(ctx, query, locationId, days, startTimes, endTimes)
	if err != nil {
		return fmt.Errorf("DeleteOutdatedBusinessHours: %w", err)
	}

	return nil
}

func (r *merchantRepository) GetBusinessHours(ctx context.Context, merchantId uuid.UUID, locationId int) (domain.BusinessHours, error) {
	query := `
	select bh.day_of_week, bh.start_time, case when bh.end_time = '24:00' then '00:00'::time else bh.end_time end
	from "BusinessHours" bh
	join "Location" l on l.id = bh.location_id
	where l.merchant_id = $1 and l.id = $2
	order by day_of_week, start_time;
	`

	businessHours := make(domain.BusinessHours)
	for day := 0; day <= 6; day++ {
		businessHours[day] = []domain.TimeSlot{}
	}

	var dayOfWeek int
	var start, end time.Time
	rows, _ := r.db.Query(ctx, query, merchantId, locationId)
	_, err := pgx.ForEachRow(rows, []any{&dayOfWeek, &start, &end}, func() error {
		businessHours[dayOfWeek] = append(businessHours[dayOfWeek], domain.TimeSlot{
			StartTime: start,
			EndTime:   end,
		})

		return nil
	})
	if err != nil {
		return domain.BusinessHours{}, fmt.Errorf("GetBusinessHours: %w", err)
	}

	return businessHours, nil
}

func (r *merchantRepository) GetBusinessHoursForDay(ctx context.Context, merchantId uuid.UUID, locationId int, dayOfWeek int) ([]domain.TimeSlot, error) {
	query := `
	select bh.start_time, case when bh.end_time = '24:00' then '00:00'::time else bh.end_time end
	from "BusinessHours" bh
	join "Location" l on l.id = bh.location_id
	where l.merchant_id = $1 and l.id = $2 and bh.day_of_week = $3
	order by start_time`

	rows, _ := r.db.Query(ctx, query, merchantId, locationId, dayOfWeek)
	bHours, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (domain.TimeSlot, error) {
		var ts domain.TimeSlot
		err := row.Scan(&ts.StartTime, &ts.EndTime)

		return ts, err
	})
	if err != nil {
		return []domain.TimeSlot{}, fmt.Errorf("GetBusinessHoursForDay: %w", err)
	}

	return bHours, nil
}

func (r *merchantRepository) GetNormalizedBusinessHours(ctx context.Context, merchantId uuid.UUID, locationId int) (domain.BusinessHours, error) {
	query := `
	select bh.day_of_week, min(bh.start_time) as start_time,
	case when max(bh.end_time) = '24:00' then '00:00'::time else max(bh.end_time) end as end_time
	from "BusinessHours" bh
	join "Location" l on l.id = bh.location_id
	where l.merchant_id = $1 and l.id = $2
	group by bh.day_of_week
	order by bh.day_of_week;`

	rows, _ := r.db.Query(ctx, query, merchantId, locationId)
	var day int
	var startTime, endTime time.Time

	result := make(domain.BusinessHours)
	_, err := pgx.ForEachRow(rows, []any{&day, &startTime, &endTime}, func() error {
		result[day] = []domain.TimeSlot{{
			StartTime: startTime,
			EndTime:   endTime,
		}}

		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("GetNormalizedBusinessHours: %w", err)
	}

	return result, nil
}

func (r *merchantRepository) SetMerchantLogo(ctx context.Context, merchantId uuid.UUID, imageId *uuid.UUID) (*uuid.UUID, error) {
	query := `
	update "Merchant" set logo_image_id = $2, updated_at = now()
	where id = $1
	returning old.logo_image_id
	`

	var previous *uuid.UUID

	err := r.db.QueryRow(ctx, query, merchantId, imageId).Scan(&previous)
	if err != nil {
		return nil, fmt.Errorf("SetMerchantLogo: %w", err)
	}

	return previous, nil
}

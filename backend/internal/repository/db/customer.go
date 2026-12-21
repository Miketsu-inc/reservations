package db

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type customerRepository struct {
	db db.DBTX
}

func NewCustomerRepository(db db.DBTX) domain.CustomerRepository {
	return &customerRepository{db: db}
}

func (r *customerRepository) WithTx(tx db.DBTX) domain.CustomerRepository {
	return &customerRepository{db: tx}
}

func (r *customerRepository) NewCustomer(ctx context.Context, merchantId uuid.UUID, customer domain.Customer) error {
	query := `
	insert into "Customer" (id, merchant_id, first_name, last_name, email, phone_number, birthday, note)
	values ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	_, err := r.db.Exec(ctx, query, customer.Id, merchantId, customer.FirstName, customer.LastName, customer.Email, customer.PhoneNumber, customer.Birthday, customer.Note)
	if err != nil {
		return fmt.Errorf("NewCustomer: %w", err)
	}

	return nil
}

func (r *customerRepository) NewCustomerFromUser(ctx context.Context, customerId, merchantId, userId uuid.UUID) (uuid.UUID, bool, bool, error) {
	query := `
	insert into "Customer" (id, merchant_id, user_id) values ($1, $2, $3)
	on conflict (merchant_id, user_id) do update
	set merchant_id = excluded.merchant_id
	returning id, is_blacklisted, (xmax = 0) as is_new`

	var IsBlacklisted bool
	var custId uuid.UUID
	var isNew bool

	err := r.db.QueryRow(ctx, query, customerId, merchantId, userId).Scan(&custId, &IsBlacklisted, &isNew)
	if err != nil {
		return uuid.UUID{}, false, false, fmt.Errorf("NewCustomerFromUser: %w", err)
	}

	return custId, IsBlacklisted, isNew, nil
}

func (r *customerRepository) UpdateCustomer(ctx context.Context, merchantId uuid.UUID, customer domain.Customer) error {
	query := `
	update "Customer" c
	set first_name = nullif($3, u.first_name), last_name = nullif($4, u.last_name), email = nullif($5, u.email),
		phone_number = nullif($6, u.phone_number), birthday = $7, note = $8, updated_at = now()
	from "Customer" c2
	left join "User" u on u.id = c2.user_id
	where c2.id = c.id and c.merchant_id = $1 and c.id = $2
	`

	_, err := r.db.Exec(ctx, query, merchantId, customer.Id, customer.FirstName, customer.LastName, customer.Email,
		customer.PhoneNumber, customer.Birthday, customer.Note)
	if err != nil {
		return fmt.Errorf("UpdateCustomer: %w", err)
	}

	return nil
}

func (r *customerRepository) CopyUserNameToCustomer(ctx context.Context, userId uuid.UUID) error {
	query := `
	update "Customer" c
	set first_name = coalesce(c.first_name, u.first_name), last_name = coalesce(c.last_name, u.last_name), updated_at = now()
	from "User" u
	where u.id = c.user_id and c.user_id = $1
	`

	_, err := r.db.Exec(ctx, query, userId)
	if err != nil {
		return fmt.Errorf("CopyUserNameToCustomer: %w", err)
	}

	return nil
}

func (r *customerRepository) DeleteCustomer(ctx context.Context, customerId uuid.UUID, merchantId uuid.UUID) error {
	query := `
	delete from "Customer"
	where user_id is null and id = $1 and merchant_id = $2
	`

	_, err := r.db.Exec(ctx, query, customerId, merchantId)
	if err != nil {
		return fmt.Errorf("DeleteCustomer: %w", err)
	}

	return nil
}

func (r *customerRepository) GetCustomers(ctx context.Context, merchantId uuid.UUID, includeBlacklisted bool) ([]domain.PublicCustomer, error) {
	query := `
	select c.id,
		   coalesce(c.first_name, u.first_name) as first_name, coalesce(c.last_name, u.last_name) as last_name,
		   coalesce(c.email, u.email) as email, coalesce(c.phone_number, u.phone_number) as phone_number, c.birthday, c.note,
		   c.user_id is null as is_dummy, c.is_blacklisted, c.blacklist_reason, u.avatar_image_id,
		count(b.id) as times_booked, count(b.id) filter (where bp.status = 'cancelled') as times_cancelled
	from "Customer" c
	left join "User" u on c.user_id = u.id
	left join "BookingParticipant" bp on c.id = bp.customer_id
	left join "Booking" b on bp.booking_id = b.id and b.merchant_id = $1
		and b.cancelled_by_merchant_at is null
	where c.merchant_id = $1 and ($2 or not c.is_blacklisted)
	group by c.id, u.first_name, u.last_name, u.email, u.phone_number, u.avatar_image_id
	`

	rows, _ := r.db.Query(ctx, query, merchantId, includeBlacklisted)
	customers, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.PublicCustomer])
	if err != nil {
		return []domain.PublicCustomer{}, fmt.Errorf("GetCustomers: %w", err)
	}

	// if customers array is empty the encoded json field will be null
	// unless an empty slice is supplied to it
	if len(customers) == 0 {
		customers = []domain.PublicCustomer{}
	}

	return customers, nil
}

func (r *customerRepository) GetCustomerInfo(ctx context.Context, merchantId uuid.UUID, customerId uuid.UUID) (domain.CustomerInfo, error) {
	query := `
	select c.id, coalesce(c.first_name, u.first_name) as first_name, coalesce(c.last_name, u.last_name) as last_name,
	coalesce(c.email, u.email) as email, coalesce(c.phone_number, u.phone_number) as phone_number, c.birthday, c.note,
	c.user_id is null as is_dummy, c.is_blacklisted, c.blacklist_reason, u.avatar_image_id
	from "Customer" c
	left join "User" u on u.id = c.user_id
	where c.id = $1 and c.merchant_id = $2`

	var customer domain.CustomerInfo
	err := r.db.QueryRow(ctx, query, customerId, merchantId).Scan(&customer.Id, &customer.FirstName, &customer.LastName,
		&customer.Email, &customer.PhoneNumber, &customer.Birthday, &customer.Note, &customer.IsDummy,
		&customer.IsBlacklisted, &customer.BlacklistReason, &customer.AvatarImageId)
	if err != nil {
		return domain.CustomerInfo{}, fmt.Errorf("GetCustomerInfo: %w", err)
	}

	return customer, nil
}

func (r *customerRepository) GetCustomerStats(ctx context.Context, merchantId uuid.UUID, customerId uuid.UUID, employeeId *int) (domain.CustomerStatistics, error) {
	query := `
	with customer_bookings as (
		select b.id, b.from_date, b.to_date, b.service_name, b.price_per_person, b.currency_code,
			case
				when b.booking_type = 'appointment' then b.status
				else bp.status
			end as status
		from "BookingParticipant" bp
		join "Booking" b on b.id = bp.booking_id and b.merchant_id = $1
		where bp.customer_id = $2 and b.cancelled_by_merchant_at is null
			and ($3::bigint is null or b.employee_id = $3)
	)
	select count(cb.id) filter (where cb.status = 'booked') as times_booked,
		count(cb.id) filter (where cb.status = 'confirmed') as times_confirmed,
		count(cb.id) filter (where cb.status = 'completed') as times_completed,
		count(cb.id) filter (where cb.status = 'cancelled') as times_cancelled,
		count(cb.id) filter (where cb.status = 'no-show') as times_no_show,
		min(cb.from_date) as first_booking,
		case
			when count(cb.id) filter (where cb.status = 'completed') = 0 then
				array[row(0::numeric, m.currency_code)]
			else array(
				select row(sum(completed.price_per_person), completed.currency_code)
				from customer_bookings completed
				where completed.status = 'completed'
				group by completed.currency_code
				order by completed.currency_code
			)
		end as completed_values,
		(
			select service_name
			from customer_bookings
			where status in ('booked', 'confirmed', 'completed')
			group by service_name
			order by count(*) desc, max(from_date) desc
			limit 1
		) as favorite_service,
		min(cb.from_date) filter (
			where cb.status in ('booked', 'confirmed') and cb.from_date >= now()
		) as next_booking
	from "Customer" c
	join "Merchant" m on m.id = c.merchant_id
	left join customer_bookings cb on true
	where c.id = $2 and c.merchant_id = $1
	group by c.id, m.currency_code
	`

	var customer domain.CustomerStatistics
	err := r.db.QueryRow(ctx, query, merchantId, customerId, employeeId).Scan(
		&customer.TimesBooked, &customer.TimesConfirmed,
		&customer.TimesCompleted, &customer.TimesCancelled, &customer.TimesNoShow,
		&customer.FirstBooking, &customer.CompletedValues,
		&customer.FavoriteService, &customer.NextBooking,
	)
	if err != nil {
		return domain.CustomerStatistics{}, fmt.Errorf("GetCustomerStats: %w", err)
	}

	return customer, nil
}

func (r *customerRepository) GetCustomersForCalendar(ctx context.Context, merchantId uuid.UUID) ([]domain.CustomerForCalendar, error) {
	query := `
	select c.id as customer_id, coalesce(c.first_name, u.first_name) as first_name, coalesce(c.last_name, u.last_name) as last_name, coalesce(c.email, u.email) as email,
		coalesce(c.phone_number, u.phone_number) as phone_number, c.birthday, c.user_id is null as is_dummy, max(b.from_date) as last_visited,
		u.avatar_image_id
	from "Customer" c
	left join "User" u on c.user_id = u.id
	left join "BookingParticipant" bp on bp.customer_id = c.id and bp.status = 'completed'
	left join "Booking" b on bp.booking_id = b.id and b.merchant_id = $1 and b.from_date < now()
	where c.merchant_id = $1
	group by c.id, u.first_name, u.last_name, u.email, u.phone_number, u.avatar_image_id
	`

	rows, _ := r.db.Query(ctx, query, merchantId)
	customers, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.CustomerForCalendar])
	if err != nil {
		return []domain.CustomerForCalendar{}, fmt.Errorf("GetCustomersForCalendar: %w", err)
	}

	return customers, nil
}

func (r *customerRepository) SetBlacklistStatusForCustomer(ctx context.Context, merchantId uuid.UUID, customerId uuid.UUID, isBlacklisted bool, blacklistReason *string) error {
	query := `
	update "Customer" set is_blacklisted = $3, blacklist_reason = $4, updated_at = now()
	where merchant_id = $1 and id = $2`

	_, err := r.db.Exec(ctx, query, merchantId, customerId, isBlacklisted, blacklistReason)
	if err != nil {
		return fmt.Errorf("SetBlacklistStatusForCustomer: %w", err)
	}

	return nil

}

func (r *customerRepository) GetCustomerEmailById(ctx context.Context, merchantId uuid.UUID, customerId uuid.UUID) (*string, error) {
	query := `
	select coalesce(c.email, u.email)
	from "Customer" c
	left join "User" u on u.id = c.user_id
	where c.id = $1 and c.merchant_id = $2
	`

	var email *string
	err := r.db.QueryRow(ctx, query, customerId, merchantId).Scan(&email)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return email, nil
		}
		return nil, fmt.Errorf("GetCustomerEmailById: %w", err)
	}

	return email, nil
}

func (r *customerRepository) GetFirstVisits(ctx context.Context, merchantId uuid.UUID, from, to time.Time) ([]time.Time, error) {
	query := `
	select min(b.from_date) as first_visit
	from "BookingParticipant" bp
	join "Booking" b on b.id = bp.booking_id
	where bp.merchant_id = $1 and bp.customer_id is not null
		and b.status <> 'cancelled' and bp.status <> 'cancelled'
		and b.from_date >= $2 and b.from_date < $3
		and not exists (
			select 1
			from "BookingParticipant" earlier_bp
			join "Booking" earlier on earlier.id = earlier_bp.booking_id
			where earlier_bp.merchant_id = bp.merchant_id and earlier_bp.customer_id = bp.customer_id
				and earlier.status <> 'cancelled' and earlier_bp.status <> 'cancelled'
				and earlier.from_date < $2
		)
	group by bp.customer_id
	`

	rows, _ := r.db.Query(ctx, query, merchantId, from, to)
	visits, err := pgx.CollectRows(rows, pgx.RowTo[time.Time])
	if err != nil {
		return nil, fmt.Errorf("GetFirstVisits: %w", err)
	}

	return visits, nil
}

package db

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type blockedTimeRepository struct {
	db db.DBTX
}

func NewBlockedTimeRepository(db db.DBTX) domain.BlockedTimeRepository {
	return &blockedTimeRepository{db: db}
}

func (r *blockedTimeRepository) WithTx(tx db.DBTX) domain.BlockedTimeRepository {
	return &blockedTimeRepository{db: tx}
}

func (r *blockedTimeRepository) BulkInsertBlockedTime(ctx context.Context, bt []domain.BlockedTime) ([]int, error) {
	query := `
	insert into "BlockedTime" (merchant_id, blocked_time_type_id, name, from_date, to_date, blocked_day, is_all_day, source)
	select $1, unnest($2::bigint[]), unnest($3::text[]), unnest($4::timestamptz[]), unnest($5::timestamptz[]),
		unnest($6::date[]), unnest($7::boolean[]), $8
	returning id
	`

	btCount := len(bt)

	merchantId := bt[0].MerchantId
	source := bt[0].Source

	blockedTimeTypeIds := make([]pgtype.Int8, btCount)
	names := make([]string, btCount)
	fromDates := make([]pgtype.Timestamptz, btCount)
	toDates := make([]pgtype.Timestamptz, btCount)
	dates := make([]pgtype.Date, btCount)
	isAllDay := make([]bool, btCount)

	for i, blockedTime := range bt {
		if blockedTime.BlockedTimeTypeId == nil {
			blockedTimeTypeIds[i] = pgtype.Int8{Valid: false}
		} else {
			blockedTimeTypeIds[i] = pgtype.Int8{Int64: int64(*blockedTime.BlockedTimeTypeId), Valid: true}
		}
		names[i] = blockedTime.Name
		if blockedTime.FromDate != nil {
			fromDates[i] = pgtype.Timestamptz{Time: *blockedTime.FromDate, Valid: true}
		} else {
			fromDates[i] = pgtype.Timestamptz{Valid: false}
		}
		if blockedTime.ToDate != nil {
			toDates[i] = pgtype.Timestamptz{Time: *blockedTime.ToDate, Valid: true}
		} else {
			toDates[i] = pgtype.Timestamptz{Valid: false}
		}
		if blockedTime.BlockedDay != nil {
			dates[i] = pgtype.Date{Time: *blockedTime.BlockedDay, Valid: true}
		} else {
			dates[i] = pgtype.Date{Valid: false}
		}
		isAllDay[i] = blockedTime.IsAllDay
	}

	var btIds []int

	rows, _ := r.db.Query(ctx, query, merchantId, blockedTimeTypeIds, names, fromDates, toDates, dates, isAllDay, source)
	btIds, err := pgx.CollectRows(rows, pgx.RowTo[int])
	if err != nil {
		return []int{}, fmt.Errorf("BulkInsertBlockedTime: %w", err)
	}

	return btIds, nil
}

func (r *blockedTimeRepository) BulkInsertEmployeeBlockedTime(ctx context.Context, merchantId uuid.UUID, blockedTimeIds []int, employeeIds []int) error {
	query := `
	insert into "EmployeeBlockedTime" (merchant_id, blocked_time_id, employee_id)
	select $1, unnest($2::bigint[]), unnest($3::bigint[])
	`

	_, err := r.db.Exec(ctx, query, merchantId, blockedTimeIds, employeeIds)
	if err != nil {
		return err
	}

	return nil
}

func (r *blockedTimeRepository) UpdateBlockedTime(ctx context.Context, bt domain.BlockedTime) error {
	query := `
	update "BlockedTime"
	set blocked_time_type_id = $3, name = $4, from_date = $5, to_date = $6, blocked_day = $7, is_all_day = $8, updated_at = now()
	where merchant_id = $1 and ID = $2`

	_, err := r.db.Exec(ctx, query, bt.MerchantId, bt.Id, bt.BlockedTimeTypeId, bt.Name, bt.FromDate, bt.ToDate, bt.BlockedDay, bt.IsAllDay)
	if err != nil {
		return fmt.Errorf("BulkInsertEmployeeBlockedTime: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) BulkUpdateBlockedTime(ctx context.Context, bt []domain.BlockedTime) error {
	query := `
	update "BlockedTime" b
	set name = u.name, from_date = u.from_date, to_date = u.to_date, blocked_day = u.blocked_day, is_all_day = u.is_all_day, updated_at = now()
	from unnest($1::bigint[], $2::text[], $3::timestamptz[], $4::timestamptz[], $5::date[], $6::boolean[])
	as u(id, name, from_date, to_date, blocked_day, is_all_day)
	where b.id = u.id
	`

	ids := make([]int, len(bt))
	names := make([]string, len(bt))
	fromDates := make([]pgtype.Timestamptz, len(bt))
	toDates := make([]pgtype.Timestamptz, len(bt))
	dates := make([]pgtype.Date, len(bt))
	isAllDay := make([]bool, len(bt))

	for i, blockedTime := range bt {
		ids[i] = blockedTime.Id
		names[i] = blockedTime.Name
		if blockedTime.FromDate != nil {
			fromDates[i] = pgtype.Timestamptz{Time: *blockedTime.FromDate, Valid: true}
		} else {
			fromDates[i] = pgtype.Timestamptz{Valid: false}
		}
		if blockedTime.ToDate != nil {
			toDates[i] = pgtype.Timestamptz{Time: *blockedTime.ToDate, Valid: true}
		} else {
			toDates[i] = pgtype.Timestamptz{Valid: false}
		}
		if blockedTime.BlockedDay != nil {
			dates[i] = pgtype.Date{Time: *blockedTime.BlockedDay, Valid: true}
		} else {
			dates[i] = pgtype.Date{Valid: false}
		}
		isAllDay[i] = blockedTime.IsAllDay
	}

	_, err := r.db.Exec(ctx, query, ids, names, fromDates, toDates, dates, isAllDay)
	if err != nil {
		return fmt.Errorf("BulkUpdateBlockedTime: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) BulkDeleteBlockedTime(ctx context.Context, btIds []int) error {
	query := `
	delete from "BlockedTime"
	where id = any($1::bigint[])
	`

	_, err := r.db.Exec(ctx, query, btIds)
	if err != nil {
		return fmt.Errorf("BulkDeleteBlockedTime: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) BulkDeleteEmployeeBlockedTime(ctx context.Context, blockedTimeIds []int, employeeIds []int) error {
	query := `
	delete from "EmployeeBlockedTime"
	where blocked_time_id = any($1::bigint[]) and employee_id = any($2::bigint[])
	`

	_, err := r.db.Exec(ctx, query, blockedTimeIds, employeeIds)
	if err != nil {
		return fmt.Errorf("BulkDeleteEmployeeBlockedTime: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) DeleteExternalCalendarBlockedTimes(ctx context.Context, extCalendarId int) error {
	query := `
	delete from "BlockedTime"
	where id in (
		select internal_id
		from "ExternalCalendarEvent"
		where external_calendar_id = $1 and internal_id is not null and internal_type = 'blocked_time'
	)
	`

	_, err := r.db.Exec(ctx, query, extCalendarId)
	if err != nil {
		return fmt.Errorf("DeleteExternalCalendarBlockedTimes: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) GetBlockedTime(ctx context.Context, blockedTimeId int) (domain.BlockedTime, error) {
	query := `
	select *
	from "BlockedTime"
	where id = $1
	`

	rows, _ := r.db.Query(ctx, query, blockedTimeId)
	blockedTime, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.BlockedTime])
	if err != nil {
		return domain.BlockedTime{}, fmt.Errorf("GetBlockedTime: %w", err)
	}

	return blockedTime, nil
}

func (r *blockedTimeRepository) GetBlockedTimeForEmployee(ctx context.Context, blockedTimeId int, employeeId int) (domain.BlockedTime, error) {
	query := `
	select bt.*
	from "BlockedTime" bt
	where id = $1 and exists (
		select 1
		from "EmployeeBlockedTime" ebt
		where ebt.blocked_time_id = bt.id and ebt.employee_id = $2
	)
	`

	rows, _ := r.db.Query(ctx, query, blockedTimeId, employeeId)
	blockedTime, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.BlockedTime])
	if err != nil {
		return domain.BlockedTime{}, fmt.Errorf("GetBlockedTimeForEmployee: %w", err)
	}

	return blockedTime, nil
}

func (r *blockedTimeRepository) GetBlockedTimeEmployees(ctx context.Context, blockedTimeId int) (domain.BlockedTimeEmployees, error) {
	query := `
	select bt.*,
		coalesce(
			array_agg(ebt.employee_id order by ebt.employee_id) filter (where ebt.employee_id is not null),
			'{}'::bigint[]
		) as employee_ids
	from "BlockedTime" bt
	left join "EmployeeBlockedTime" ebt on ebt.blocked_time_id = bt.id
	where bt.id = $1
	group by bt.id
	`

	rows, _ := r.db.Query(ctx, query, blockedTimeId)
	blockedTime, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.BlockedTimeEmployees])
	if err != nil {
		return domain.BlockedTimeEmployees{}, fmt.Errorf("GetBlockedTimeEmployees: %w", err)
	}

	return blockedTime, nil
}

// Only active employees are listed, a blocked time without any is unassigned
func (r *blockedTimeRepository) GetBlockedTimesForCalendar(ctx context.Context, merchantId uuid.UUID, employeeId *int,
	startTime, endTime, startDay, endDay time.Time) ([]domain.BlockedTimeEvent, error) {
	query := `
	select bt.id, bt.name, bt.from_date, bt.to_date, bt.blocked_day, bt.is_all_day, btt.icon, btt.id as blocked_time_type_id,
		coalesce(emp.employee_ids, '{}'::bigint[]) as employee_ids
	from "BlockedTime" bt
	left join "BlockedTimeType" btt on btt.id = bt.blocked_time_type_id
	left join lateral (
		select array_agg(ebt.employee_id order by ebt.employee_id) as employee_ids
		from "EmployeeBlockedTime" ebt
		join "Employee" e on e.id = ebt.employee_id
		where ebt.blocked_time_id = bt.id and e.is_active
	) emp on true
	where bt.merchant_id = $1
		and (
			(bt.is_all_day and bt.blocked_day >= $4::date and bt.blocked_day < $5::date)
			or
			(not bt.is_all_day and bt.from_date < $3 and bt.to_date > $2)
		)
		and ($6::bigint is null or $6 = any(emp.employee_ids))
	order by bt.id
	`

	rows, _ := r.db.Query(ctx, query, merchantId, startTime, endTime, startDay, endDay, employeeId)
	blockedTimes, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.BlockedTimeEvent])
	if err != nil {
		return []domain.BlockedTimeEvent{}, fmt.Errorf("GetBlockedTimesForCalendar: %w", err)
	}

	return blockedTimes, nil
}

func (r *blockedTimeRepository) GetBlockedTimesByEmployees(ctx context.Context, merchantId uuid.UUID, employeeIds []int,
	startTime, endTime, startDay, endDay time.Time) (map[int][]domain.BlockedTimes, error) {
	query := `
	select ebt.employee_id, bt.from_date, bt.to_date, bt.blocked_day, bt.is_all_day
	from "BlockedTime" bt
	join "EmployeeBlockedTime" ebt on ebt.blocked_time_id = bt.id
	where bt.merchant_id = $1
		and ebt.employee_id = any($2::bigint[])
		and (
			(bt.is_all_day and bt.blocked_day >= $5::date and bt.blocked_day < $6::date)
			or
			(not bt.is_all_day and bt.to_date > $3 and bt.from_date < $4)
		)
	order by ebt.employee_id, coalesce(bt.from_date, bt.blocked_day::timestamp)`

	result := make(map[int][]domain.BlockedTimes, len(employeeIds))

	var empId int
	var bt domain.BlockedTimes

	rows, _ := r.db.Query(ctx, query, merchantId, employeeIds, startTime, endTime, startDay, endDay)
	_, err := pgx.ForEachRow(rows, []any{&empId, &bt.FromDate, &bt.ToDate, &bt.BlockedDay, &bt.IsAllDay}, func() error {
		result[empId] = append(result[empId], bt)
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("GetBlockedTimeByEmployees: %w", err)
	}

	return result, nil
}

func (r *blockedTimeRepository) NewBlockedTimeType(ctx context.Context, merchantId uuid.UUID, btt domain.BlockedTimeType) error {
	query := `
	insert into "BlockedTimeType" (merchant_id, name, duration, icon)
	values ($1, $2, $3, $4)
	`

	_, err := r.db.Exec(ctx, query, merchantId, btt.Name, btt.Duration, btt.Icon)
	if err != nil {
		return fmt.Errorf("NewBlockedTimeType: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) UpdateBlockedTimeType(ctx context.Context, merchantId uuid.UUID, btt domain.BlockedTimeType) error {
	query := `
	update "BlockedTimeType"
	set name = $3, duration = $4, icon = $5, updated_at = now()
	where merchant_id = $1 and id = $2
	`
	_, err := r.db.Exec(ctx, query, merchantId, btt.Id, btt.Name, btt.Duration, btt.Icon)
	if err != nil {
		return fmt.Errorf("UpdateBlockedTimeType: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) DeleteBlockedTimeType(ctx context.Context, merchantId uuid.UUID, typeId int) error {
	query := `
	delete from "BlockedTimeType" where merchant_id = $1 and id = $2`

	_, err := r.db.Exec(ctx, query, merchantId, typeId)
	if err != nil {
		return fmt.Errorf("DeleteBlockedTimeType: %w", err)
	}

	return nil
}

func (r *blockedTimeRepository) GetAllBlockedTimeTypes(ctx context.Context, merchantId uuid.UUID) ([]domain.BlockedTimeType, error) {
	query := `
	select ID, name, duration, icon from "BlockedTimeType"
	where merchant_id = $1
	order by id asc
	`

	rows, _ := r.db.Query(ctx, query, merchantId)
	types, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.BlockedTimeType])
	if err != nil {
		return []domain.BlockedTimeType{}, fmt.Errorf("GetAllBlockedTimeTypes: %w", err)
	}

	return types, nil
}

func (r *blockedTimeRepository) IsMerchantBlockedTimeType(ctx context.Context, merchantId uuid.UUID, typeId int) (bool, error) {
	query := `
	select exists (
		select 1 from "BlockedTimeType"
		where merchant_id = $1 and id = $2
	)`

	var exists bool

	err := r.db.QueryRow(ctx, query, merchantId, typeId).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("IsMerchantBlockedTimeType: %w", err)
	}

	return exists, nil
}

func (r *blockedTimeRepository) GetDaysOff(ctx context.Context, merchantId uuid.UUID, startDay, endDay time.Time) ([]domain.DayOff, error) {
	query := `
	select ebt.employee_id, bt.blocked_day, coalesce(btt.name, bt.name) as reason
	from "BlockedTime" bt
	join "EmployeeBlockedTime" ebt on ebt.blocked_time_id = bt.id
	left join "BlockedTimeType" btt on btt.id = bt.blocked_time_type_id
	where bt.merchant_id = $1 and bt.is_all_day
		and bt.blocked_day >= $2::date and bt.blocked_day < $3::date
	order by bt.blocked_day, ebt.employee_id
	`

	rows, _ := r.db.Query(ctx, query, merchantId, startDay, endDay)
	daysOff, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.DayOff])
	if err != nil {
		return nil, fmt.Errorf("GetDaysOff: %w", err)
	}

	return daysOff, nil
}

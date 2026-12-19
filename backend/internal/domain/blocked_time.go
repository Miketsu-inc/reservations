package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type BlockedTimeRepository interface {
	WithTx(db.DBTX) BlockedTimeRepository

	BulkInsertBlockedTime(ctx context.Context, blockedTimes []BlockedTime) ([]int, error)
	BulkInsertEmployeeBlockedTime(ctx context.Context, merchantId uuid.UUID, blockedTimeIds []int, employeeIds []int) error
	UpdateBlockedTime(ctx context.Context, blockedTime BlockedTime) error
	BulkUpdateBlockedTime(ctx context.Context, blockedTime []BlockedTime) error
	BulkDeleteBlockedTime(ctx context.Context, blockedTimeIds []int) error
	BulkDeleteEmployeeBlockedTime(ctx context.Context, blockedTimeIds []int, employeeIds []int) error
	DeleteExternalCalendarBlockedTimes(ctx context.Context, extCalendarId int) error

	GetBlockedTime(ctx context.Context, blockedTimeId int) (BlockedTime, error)
	GetBlockedTimeForEmployee(ctx context.Context, blockedTime int, employeeId int) (BlockedTime, error)
	GetBlockedTimeEmployees(ctx context.Context, blockedTimeId int) (BlockedTimeEmployees, error)
	GetBlockedTimesForCalendar(ctx context.Context, merchantId uuid.UUID, employeeId *int, startTime, endTime, startDay, endDay time.Time) ([]BlockedTimeEvent, error)
	GetBlockedTimesByEmployees(ctx context.Context, merchantId uuid.UUID, employeeIds []int, startTime, endTime, startDay, endDay time.Time) (map[int][]BlockedTimes, error)
	// Full days off in [startDay, endDay], with the type's name as the reason
	GetDaysOff(ctx context.Context, merchantId uuid.UUID, startDay, endDay time.Time) ([]DayOff, error)

	NewBlockedTimeType(ctx context.Context, merchantId uuid.UUID, blockedTimeType BlockedTimeType) error
	UpdateBlockedTimeType(ctx context.Context, merchantId uuid.UUID, blockedTimeType BlockedTimeType) error
	DeleteBlockedTimeType(ctx context.Context, merchantId uuid.UUID, blockedTimeId int) error

	GetAllBlockedTimeTypes(ctx context.Context, merchantId uuid.UUID) ([]BlockedTimeType, error)
	IsMerchantBlockedTimeType(ctx context.Context, merchantId uuid.UUID, typeId int) (bool, error)
}

type BlockedTime struct {
	Id                int                `json:"id" db:"id"`
	MerchantId        uuid.UUID          `json:"merchant_id" db:"merchant_id"`
	BlockedTimeTypeId *int               `json:"blocked_time_type_id" db:"blocked_time_type_id"`
	Name              string             `json:"name" db:"name"`
	FromDate          *time.Time         `json:"from_date" db:"from_date"`
	ToDate            *time.Time         `json:"to_date" db:"to_date"`
	BlockedDay        *time.Time         `json:"blocked_day" db:"blocked_day"`
	IsAllDay          bool               `json:"is_all_day" db:"is_all_day"`
	Source            *types.EventSource `json:"source" db:"source"`
	CreatedAt         time.Time          `json:"created_at" db:"created_at"`
	UpdatedAt         time.Time          `json:"updated_at" db:"updated_at"`
}

type BlockedTimeEmployees struct {
	BlockedTime
	EmployeeIds []int `db:"employee_ids"`
}

type BlockedTimes struct {
	FromDate   *time.Time `db:"from_date"`
	ToDate     *time.Time `db:"to_date"`
	BlockedDay *time.Time `db:"blocked_day"`
	IsAllDay   bool       `db:"is_all_day"`
}

type BlockedTimeType struct {
	Id       int    `json:"id" db:"id"`
	Name     string `json:"name" db:"name"`
	Duration int    `json:"duration" db:"duration"`
	Icon     string `json:"icon" db:"icon"`
}

type BlockedTimeEvent struct {
	ID                int        `json:"id" db:"id"`
	EmployeeIds       []int      `json:"employee_ids" db:"employee_ids"`
	Name              string     `json:"name" db:"name"`
	FromDate          *time.Time `json:"from_date" db:"from_date"`
	ToDate            *time.Time `json:"to_date" db:"to_date"`
	BlockedDay        *time.Time `json:"blocked_day" db:"blocked_day"`
	IsAllDay          bool       `json:"is_all_day" db:"is_all_day"`
	Icon              *string    `json:"icon" db:"icon"`
	BlockedTimeTypeId *int       `json:"blocked_time_type_id" db:"blocked_time_type_id"`
}

type DayOff struct {
	EmployeeId int       `db:"employee_id"`
	Day        time.Time `db:"blocked_day"`
	Reason     string    `db:"reason"`
}

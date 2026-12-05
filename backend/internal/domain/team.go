package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type TeamRepository interface {
	WithTx(tx db.DBTX) TeamRepository

	NewEmployee(ctx context.Context, employee Employee) (int, error)
	UpdateEmployee(ctx context.Context, employee Employee) error
	UpdateUserEmployee(ctx context.Context, employee Employee) error
	CopyUserNameToEmployee(ctx context.Context, userId uuid.UUID) error
	SetEmployeeAvatar(ctx context.Context, merchantId uuid.UUID, employeeId int, imageId *uuid.UUID) (*uuid.UUID, error)
	DeleteEmployee(ctx context.Context, merchantId uuid.UUID, employeeId int) error
	GetEmployee(ctx context.Context, merchantId uuid.UUID, employeeId int) (Employee, error)

	GetEmployees(ctx context.Context, merchantId uuid.UUID) ([]Employee, error)
	GetActiveEmployees(ctx context.Context, merchantId uuid.UUID) ([]Employee, error)
	GetActiveEmployeesForService(ctx context.Context, merchantId uuid.UUID, serviceId int) ([]EmployeeWithServiceOverrides, error)

	GetMerchantIdByEmployee(ctx context.Context, employeeId int) (uuid.UUID, error)

	NewEmployeeInvitation(ctx context.Context, inv EmployeeInvitation) (int, error)
	UpdateEmployeeInvitation(ctx context.Context, inv EmployeeInvitation) error
	UpdateEmployeeInvitationsStatus(ctx context.Context, invitationIds []int, status types.EmployeeInvitationStatus) error
	AcceptEmployeeInvitation(ctx context.Context, invitationId int) error
	DeclineEmployeeInvitation(ctx context.Context, invitationId int) error
	RevokeEmployeeInvitation(ctx context.Context, invitationId int) error

	GetEmployeeInvitation(ctx context.Context, invitationId int) (EmployeeInvitation, error)
	GetEmployeeInvitationByEmail(ctx context.Context, merchantId uuid.UUID, email string) (EmployeeInvitation, error)
	GetEmployeeInvitationByTokenHash(ctx context.Context, tokenHash string) (EmployeeInvitation, error)
	GetEmployeeInvitations(ctx context.Context, merchantId uuid.UUID) ([]EmployeeInvitation, error)
	// Get invitations that are expired but their status in not yet in 'expired'
	GetExpiredEmployeeInvitations(ctx context.Context, expiry time.Time, limit int) ([]EmployeeInvitation, error)

	NewEmployeePreferences(ctx context.Context, employeeId int) error
	UpdateEmployeePreferences(ctx context.Context, employeeId int, preferences EmployeePreferences) error
	GetEmployeePreferences(ctx context.Context, employeeId int) (EmployeePreferences, error)
}

type Employee struct {
	Id          int                `db:"id"`
	UserId      *uuid.UUID         `db:"user_id"`
	MerchantId  uuid.UUID          `db:"merchant_id"`
	Role        types.EmployeeRole `db:"role"`
	FirstName   *string            `db:"first_name"`
	LastName    *string            `db:"last_name"`
	Email       *string            `db:"email"`
	PhoneNumber *string            `db:"phone_number"`
	IsActive    bool               `db:"is_active"`
	// The employee's own picture, or the underlying user's picture
	AvatarImageId *uuid.UUID `db:"avatar_image_id"`
	HasOwnAvatar  bool       `db:"has_own_avatar"`
}

type EmployeeInvitation struct {
	Id         int                            `db:"id"`
	Status     types.EmployeeInvitationStatus `db:"status"`
	MerchantId uuid.UUID                      `db:"merchant_id"`
	Email      string                         `db:"email"`
	Role       types.EmployeeInvitationRole   `db:"role"`
	TokenHash  string                         `db:"token_hash"`
	InvitedBy  *int                           `db:"invited_by"`
	InvitedAt  time.Time                      `db:"invited_at"`
	ExpiresAt  time.Time                      `db:"expires_at"`
	AcceptedAt *time.Time                     `db:"accepted_at"`
	RevokedAt  *time.Time                     `db:"revoked_at"`
	DeclinedAt *time.Time                     `db:"declined_at"`
	CreatedAt  time.Time                      `db:"created_at"`
	UpdatedAt  time.Time                      `db:"updated_at"`
}

func (e EmployeeInvitation) IsExpired() bool {
	return e.ExpiresAt.Before(time.Now().UTC())
}

func (e EmployeeInvitation) IsPending() bool {
	return e.Status == types.EmployeeInvitationStatusPending && !e.IsExpired()
}

type EmployeePreferences struct {
	EmployeeId     int       `db:"employee_id"`
	FirstDayOfWeek string    `db:"first_day_of_week"`
	TimeFormat     string    `db:"time_format"`
	CalendarView   string    `db:"calendar_view"`
	TimeFrequency  time.Time `db:"time_frequency"`
}

type EmployeeWithServiceOverrides struct {
	Id              int                `db:"id"`
	Role            types.EmployeeRole `db:"role"`
	FirstName       *string            `db:"first_name"`
	LastName        *string            `db:"last_name"`
	Email           *string            `db:"email"`
	PhoneNumber     *string            `db:"phone_number"`
	AvatarImageId   *uuid.UUID         `db:"avatar_image_id"`
	Duration        *int               `db:"duration"`
	Price           *currencyx.Price   `db:"price_per_person"`
	PriceType       *types.PriceType   `db:"price_type"`
	MaxParticipants *int               `db:"max_participants"`
}

type MinimalEmployeeInfo struct {
	Id            *int       `json:"id,omitempty"`
	FirstName     *string    `json:"first_name"`
	LastName      *string    `json:"last_name"`
	AvatarImageId *uuid.UUID `json:"avatar_image_id"`
}

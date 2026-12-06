package db

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
	"golang.org/x/text/language"
)

type userRepository struct {
	db db.DBTX
}

func NewUserRepository(db db.DBTX) domain.UserRepository {
	return &userRepository{db: db}
}

func (r *userRepository) WithTx(tx db.DBTX) domain.UserRepository {
	return &userRepository{db: tx}
}

func (r *userRepository) NewUser(ctx context.Context, user domain.User) error {
	query := `
	insert into "User" (id, first_name, last_name, email, phone_number, password_hash, jwt_refresh_version, language,
		auth_provider, provider_id)
	values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
	`

	_, err := r.db.Exec(ctx, query, user.Id, user.FirstName, user.LastName, user.Email, user.PhoneNumber, user.PasswordHash,
		user.JwtRefreshVersion, user.Language, user.AuthProvider, user.ProviderId)
	if err != nil {
		return fmt.Errorf("NewUser: %w", err)
	}

	return nil
}

func (r *userRepository) GetUser(ctx context.Context, user_id uuid.UUID) (domain.User, error) {
	query := `
	select *
	from "User"
	where id = $1
	`

	var user domain.User
	rows, _ := r.db.Query(ctx, query, user_id)
	user, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.User])
	if err != nil {
		return domain.User{}, fmt.Errorf("GetUser: %w", err)
	}

	return user, nil
}

func (r *userRepository) GetUserByEmail(ctx context.Context, email string) (domain.User, error) {
	query := `
	select *
	from "User"
	where email = lower($1)
	`

	rows, _ := r.db.Query(ctx, query, email)
	user, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[domain.User])
	if err != nil {
		return domain.User{}, fmt.Errorf("GetUserByEmail: %w", err)
	}

	return user, nil
}

func (r *userRepository) GetUserJwtRefreshVersion(ctx context.Context, userID uuid.UUID) (int, error) {
	query := `
	select jwt_refresh_version from "User"
	where id = $1
	`

	var refreshVersion int
	err := r.db.QueryRow(ctx, query, userID).Scan(&refreshVersion)
	if err != nil {
		return 0, fmt.Errorf("GetUserJwtRefreshVersion: %w", err)
	}

	return refreshVersion, nil
}

func (r *userRepository) GetUserLanguage(ctx context.Context, userId uuid.UUID) (language.Tag, error) {
	query := `
	select language from "User"
	where id = $1
	`

	var langStr string
	err := r.db.QueryRow(ctx, query, userId).Scan(&langStr)
	if err != nil {
		return language.Tag{}, fmt.Errorf("GetUserLanguage: %w", err)
	}

	tag, err := language.Parse(langStr)
	if err != nil {
		return language.Tag{}, fmt.Errorf("GetUserLanguage: %w", err)
	}

	return tag, nil
}

func (r *userRepository) GetEmployeeActorInfo(ctx context.Context, merchantId uuid.UUID, userId uuid.UUID) (domain.EmployeeActorInfo, error) {
	query := `
	select e.id, e.role, m.subscription_tier, m.timezone, m.currency_code
	from "Employee" e
	join "Merchant" m on m.id = e.merchant_id
	where e.merchant_id = $1 and e.user_id = $2
	`

	var info domain.EmployeeActorInfo
	var timezone string
	err := r.db.QueryRow(ctx, query, merchantId, userId).Scan(&info.Id, &info.Role, &info.SubTier, &timezone, &info.CurrencyCode)
	if err != nil {
		return domain.EmployeeActorInfo{}, fmt.Errorf("GetEmployeeActorInfo: %w", err)
	}

	info.Timezone, err = time.LoadLocation(timezone)
	if err != nil {
		return domain.EmployeeActorInfo{}, fmt.Errorf("GetEmployeeActorInfo: %w", err)
	}

	return info, nil
}

func (r *userRepository) GetEmployeesByUser(ctx context.Context, userId uuid.UUID) ([]domain.EmployeeAuthInfo, error) {
	query := `
	select e.id, e.merchant_id, m.name as merchant_name, m.url_name as merchant_url_name, e.role, m.currency_code,
		coalesce(e.avatar_image_id, u.avatar_image_id) as avatar_image_id
	from "Employee" e
	join "Merchant" m on m.id = e.merchant_id
	join "User" u on u.id = e.user_id
	where e.user_id = $1
	`

	rows, _ := r.db.Query(ctx, query, userId)
	employeeAuthInfo, err := pgx.CollectRows(rows, pgx.RowToStructByName[domain.EmployeeAuthInfo])
	if err != nil {
		return []domain.EmployeeAuthInfo{}, fmt.Errorf("GetEmployeesByUser: %w", err)
	}

	return employeeAuthInfo, nil
}

func (r *userRepository) UpdateUser(ctx context.Context, user domain.UserCore) error {
	query := `
	update "User"
	set first_name = $2, last_name = $3, phone_number = $4, email = $5,
		email_verified_at = case when email = $5 then email_verified_at end, updated_at = now()
	where id = $1
	`

	_, err := r.db.Exec(ctx, query, user.Id, user.FirstName, user.LastName, user.PhoneNumber, user.Email)
	if err != nil {
		return fmt.Errorf("UpdateUser: %w", err)
	}

	return nil
}

func (r *userRepository) UpdatePassword(ctx context.Context, userId uuid.UUID, passwordHash string) error {
	query := `
	update "User"
	set password_hash = $2, updated_at = now()
	where id = $1
	`

	_, err := r.db.Exec(ctx, query, userId, passwordHash)
	if err != nil {
		return fmt.Errorf("UpdatePassword: %w", err)
	}

	return nil
}

func (r *userRepository) DeleteUser(ctx context.Context, userId uuid.UUID) error {
	query := `
	delete from "User"
	where id = $1
	`

	_, err := r.db.Exec(ctx, query, userId)
	if err != nil {
		return fmt.Errorf("DeleteUser: %w", err)
	}

	return nil
}

func (r *userRepository) IsEmailUnique(ctx context.Context, email string) (bool, error) {
	query := `
	select 1 from "User"
	where email = lower($1)
	`

	var exists *int
	err := r.db.QueryRow(ctx, query, email).Scan(&exists)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return true, nil
		}
		return false, fmt.Errorf("IsEmailUnique: %w", err)
	}

	return false, nil
}

func (r *userRepository) IsPhoneNumberUnique(ctx context.Context, phoneNumber string) (bool, error) {
	query := `
	select 1 from "User"
	where phone_number = $1
	`

	var exists *int
	err := r.db.QueryRow(ctx, query, phoneNumber).Scan(&exists)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return true, nil
		}
		return false, fmt.Errorf("IsPhoneNumberUnique: %w", err)
	}

	return false, nil
}

func (r *userRepository) IncrementUserJwtRefreshVersion(ctx context.Context, userID uuid.UUID) (int, error) {
	query := `
	update "User"
	set jwt_refresh_version = jwt_refresh_version + 1, updated_at = now()
	where id = $1
	returning jwt_refresh_version
	`

	var refreshVersion int

	err := r.db.QueryRow(ctx, query, userID).Scan(&refreshVersion)
	if err != nil {
		return 0, fmt.Errorf("IncrementUserJwtRefreshVersion: %w", err)
	}

	return refreshVersion, nil
}

func (r *userRepository) FindOauthUser(ctx context.Context, provider types.AuthProviderType, providerId string) (uuid.UUID, error) {
	query := `
	select id from "User"
	where auth_provider = $1 and provider_id = $2
	`

	var id uuid.UUID
	err := r.db.QueryRow(ctx, query, provider, providerId).Scan(&id)
	if err != nil {
		return uuid.Nil, fmt.Errorf("FindOauthUser: %w", err)
	}

	return id, nil
}

func (r *userRepository) SetUserAvatar(ctx context.Context, userId uuid.UUID, imageId *uuid.UUID) (*uuid.UUID, error) {
	query := `
	update "User" set avatar_image_id = $2, updated_at = now()
	where id = $1
	returning old.avatar_image_id
	`

	var previous *uuid.UUID

	err := r.db.QueryRow(ctx, query, userId, imageId).Scan(&previous)
	if err != nil {
		return nil, fmt.Errorf("SetUserAvatar: %w", err)
	}

	return previous, nil
}

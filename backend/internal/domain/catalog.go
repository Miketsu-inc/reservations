package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type CatalogRepository interface {
	WithTx(tx db.DBTX) CatalogRepository

	NewService(ctx context.Context, service Service) (int, error)
	// returns the old category id if service was under one
	UpdateService(ctx context.Context, service Service) (*int, error)
	DeleteService(ctx context.Context, merchantId uuid.UUID, serviceId int) (*int, error)

	DeactivateService(ctx context.Context, merchantId uuid.UUID, serviceId int) error
	ActivateService(ctx context.Context, merchantId uuid.UUID, serviceId int) error
	ReorderServices(ctx context.Context, merchantId uuid.UUID, categoryId *int, serviceIds []int) error
	ReorderServicesAfterUpdate(ctx context.Context, categoryId *int, merchantId uuid.UUID, exludeServiceId *int) error

	GetServicesGroupedByCategory(ctx context.Context, merchantId uuid.UUID) ([]ServicesGroupedByCategory, error)
	GetServicesForCalendar(ctx context.Context, merchantId uuid.UUID, employeeId *int) ([]ServicesGroupedByCategoriesForCalendar, error)
	GetServiceWithPhases(ctx context.Context, serviceId int, merchantId uuid.UUID) (Service, error)
	GetServicesForMerchantPage(ctx context.Context, merchantId uuid.UUID, employeeId *int) ([]MerchantPageServicesGroupedByCategory, error)
	GetServiceDetailsForMerchantPage(ctx context.Context, merchantId uuid.UUID, serviceId int, locationId int) (PublicServiceDetails, error)
	GetAllServicePageData(ctx context.Context, serviceId int, merchantId uuid.UUID) (ServicePageData, error)
	GetServicePageFormOptions(ctx context.Context, merchantId uuid.UUID) (ServicePageFormOptions, error)
	GetMinimalServiceInfo(ctx context.Context, merchantId uuid.UUID, serviceId int, locationId int, employeeId *int) (MinimalServiceInfo, error)
	GetServiceWithPhasesForEmployees(ctx context.Context, serviceId int, employeeIds []int) (map[int]Service, error)
	GetEmployeeIdsForService(ctx context.Context, merchantId uuid.UUID, serviceId int) ([]int, error)
	GetEmployeeServiceSettings(ctx context.Context, merchantId uuid.UUID, serviceId int) ([]EmployeeServiceSettings, error)
	GetEmployeeServicePhaseOverrides(ctx context.Context, merchantId uuid.UUID, serviceId int) ([]EmployeeServicePhase, error)

	NewServicePhases(ctx context.Context, serviceId int, servicePhases []ServicePhase) error
	UpdateServicePhases(ctx context.Context, servicePhases []ServicePhase) error
	UpdateServicePhaseDuration(ctx context.Context, serviceId int, duration int) error
	DeleteServicePhases(ctx context.Context, phaseIds []int) error
	DeleteServicePhasesForService(ctx context.Context, serviceId int) error
	GetServicePhases(ctx context.Context, serviceId int) ([]ServicePhase, error)

	NewServiceCategory(ctx context.Context, merchantId uuid.UUID, serviceCategory ServiceCategory) error
	UpdateServiceCategory(ctx context.Context, merchantId uuid.UUID, serviceCategory ServiceCategory) error
	DeleteServiceCategory(ctx context.Context, merchantId uuid.UUID, serviceCategoryId int) error
	ReorderServiceCategories(ctx context.Context, merchantId uuid.UUID, categoryIds []int) error

	NewServiceProduct(ctx context.Context, merchantId uuid.UUID, connectedProducts []ConnectedProducts) error
	UpdateServiceProducts(ctx context.Context, merchantId uuid.UUID, serviceId int, connectedProducts []ConnectedProducts) error
	DeleteServiceProducts(ctx context.Context, serviceId int, productIds []int) error
	GetServiceProducts(ctx context.Context, serviceId int) ([]ConnectedProducts, error)

	BulkInsertEmployeeService(ctx context.Context, merchantId uuid.UUID, employeeServices []EmployeeService) error
	BulkDeleteEmployeeService(ctx context.Context, serviceId int, employeeIds []int) error
	BulkUpsertEmployeeServiceSettings(ctx context.Context, merchantId uuid.UUID, employeeServices []EmployeeService) error
	BulkUpdateEmployeeServiceDurations(ctx context.Context, employeeServices []EmployeeService) error
	BulkDeleteEmployeeServicePhases(ctx context.Context, serviceId int, employeeIds []int) error
	BulkInsertEmployeeServicePhases(ctx context.Context, phases []EmployeeServicePhase) error
}

type Service struct {
	Id               int                 `db:"id" json:"id"`
	MerchantId       uuid.UUID           `db:"merchant_id" json:"merchant_id"`
	CategoryId       *int                `db:"category_id" json:"category_id"`
	BookingType      types.BookingType   `db:"booking_type" json:"booking_type"`
	Name             string              `db:"name" json:"name"`
	Description      *string             `db:"description" json:"description"`
	Color            string              `db:"color" json:"color"`
	Duration         int                 `db:"duration" json:"duration"`
	Price            *currencyx.Price    `db:"price_per_person" json:"price_per_person"`
	PriceType        types.PriceType     `db:"price_type" json:"price_type"`
	IsActive         bool                `db:"is_active" json:"is_active"`
	Sequence         int                 `db:"sequence" json:"sequence"`
	MinParticipants  int                 `db:"min_participants" json:"min_participants"`
	MaxParticipants  int                 `db:"max_participants" json:"max_participants"`
	CancelDeadline   *int                `db:"cancel_deadline" json:"cancel_deadline"`
	BookingWindowMin *int                `db:"booking_window_min" json:"booking_window_min"`
	BookingWindowMax *int                `db:"booking_window_max" json:"booking_window_max"`
	BufferTime       *int                `db:"buffer_time" json:"buffer_time"`
	ApprovalPolicy   *types.ApprovalType `db:"approval_policy" json:"approval_policy"`
	// for convenience we do not really query the service without the phases anyway
	Phases []ServicePhase
}

func (s *Service) IsGroupService() bool {
	return s.BookingType == types.BookingTypeClass || s.BookingType == types.BookingTypeEvent
}

func (s *Service) GetTotalDuration() time.Duration {
	return time.Duration(s.Duration) * time.Minute
}

func (s *Service) CalculateNewBookingPhases(bookingId int, startTime time.Time) []BookingPhase {
	if len(s.Phases) == 0 {
		return []BookingPhase{}
	}

	bookingPhases := make([]BookingPhase, len(s.Phases))
	bookingStart := startTime

	for i, phase := range s.Phases {
		bookingEnd := bookingStart.Add(phase.GetDuration())

		bookingPhases[i] = BookingPhase{
			BookingId:      bookingId,
			ServicePhaseId: &phase.Id,
			FromDate:       bookingStart,
			ToDate:         bookingEnd,
			PhaseType:      phase.PhaseType,
		}

		bookingStart = bookingEnd
	}

	return bookingPhases
}

type ServicePhase struct {
	Id        int                    `db:"id" json:"id"`
	ServiceId int                    `db:"service_id" json:"service_id"`
	Name      string                 `db:"name" json:"name"`
	Sequence  int                    `db:"sequence" json:"sequence"`
	Duration  int                    `db:"duration" json:"duration"`
	PhaseType types.ServicePhaseType `db:"phase_type" json:"phase_type"`
	CreatedAt time.Time              `db:"created_at" json:"created_at"`
	UpdatedAt time.Time              `db:"updated_at" json:"updated_at"`
}

func (sp *ServicePhase) IsEqual(phase ServicePhase) bool {
	return sp.Id == phase.Id &&
		sp.ServiceId == phase.ServiceId &&
		sp.Name == phase.Name &&
		sp.Sequence == phase.Sequence &&
		sp.Duration == phase.Duration &&
		sp.PhaseType == phase.PhaseType
}

func (sp *ServicePhase) GetDuration() time.Duration {
	return time.Duration(sp.Duration) * time.Minute
}

type ServiceCategory struct {
	Id         int       `db:"id"`
	MerchantId uuid.UUID `db:"merchant_id"`
	LocationId int       `db:"location_id"`
	Name       string    `db:"name"`
	Sequence   int       `db:"sequence"`
}

type ServiceSettings struct {
	CancelDeadline   *int                `json:"cancel_deadline"`
	BookingWindowMin *int                `json:"booking_window_min"`
	BookingWindowMax *int                `json:"booking_window_max"`
	BufferTime       *int                `json:"buffer_time"`
	ApprovalPolicy   *types.ApprovalType `json:"approval_policy"`
}

type ServiceEmployees struct {
	Id          int               `json:"id"`
	Name        string            `json:"name"`
	Color       string            `json:"color"`
	Duration    int               `json:"duration"`
	BookingType types.BookingType `json:"booking_type"`
	IsActive    bool              `json:"is_active"`
	Sequence    int               `json:"sequence"`
	EmployeeIds []int             `json:"employee_ids"`
}

type ServicesGroupedByCategory struct {
	Id       *int               `json:"id"`
	Name     *string            `json:"name"`
	Sequence *int               `json:"sequence"`
	Services []ServiceEmployees `json:"services"`
}

type MerchantPageService struct {
	Id              int                    `json:"id"`
	CategoryId      *int                   `json:"category_id"`
	Name            string                 `json:"name"`
	Description     *string                `json:"description"`
	Duration        int                    `json:"duration"`
	MinDuration     int                    `json:"min_duration"`
	MaxDuration     int                    `json:"max_duration"`
	Price           *currencyx.Price       `json:"price"`
	PriceType       types.PriceType        `json:"price_type"`
	MaxParticipants int                    `json:"max_participants"`
	BookingType     types.BookingType      `json:"booking_type"`
	Sequence        int                    `json:"sequence"`
	PriceOverrides  []ServicePriceOverride `json:"price_overrides,omitempty"`
}

type MerchantPageServicesGroupedByCategory struct {
	Id       *int                  `json:"id"`
	Name     *string               `json:"name"`
	Sequence *int                  `json:"sequence"`
	Services []MerchantPageService `json:"services"`
}

type ServicePageData struct {
	Id              int                           `db:"id"`
	BookingType     types.BookingType             `db:"booking_type"`
	CategoryId      *int                          `db:"category_id"`
	Name            string                        `db:"name"`
	Description     *string                       `db:"description"`
	Color           string                        `db:"color"`
	Duration        int                           `db:"duration"`
	Price           *currencyx.Price              `db:"price_per_person"`
	PriceType       types.PriceType               `db:"price_type"`
	IsActive        bool                          `db:"is_active"`
	Sequence        int                           `db:"sequence"`
	MinParicipants  int                           `db:"min_participants"`
	MaxParticipants int                           `db:"max_participants"`
	Settings        ServiceSettings               `db:"settings"`
	Phases          []ServicePhase                `db:"phases"`
	EmployeeIds     []int                         `db:"employee_ids"`
	Products        []MinimalProductInfoWithUsage `db:"used_products"`
}

type ServicePageFormOptions struct {
	Products   []MinimalProductInfo `json:"products"`
	Categories []ServiceCategory    `json:"categories"`
}

type ConnectedProducts struct {
	ProductId  int `json:"product_id"`
	ServiceId  int `json:"service_id"`
	AmountUsed int `json:"amount_used"`
}

type ServiceInfoForProducts struct {
	Id    int    `json:"id" db:"id"`
	Name  string `json:"name"`
	Color string `json:"color"`
}

type PublicServiceDetails struct {
	Id                int              `json:"id"`
	Name              string           `json:"name"`
	Description       *string          `json:"description"`
	Duration          int              `json:"duration"`
	Price             *currencyx.Price `json:"price"`
	PriceType         types.PriceType  `json:"price_type"`
	FormattedLocation string           `json:"formatted_location"`
	GeoPoint          types.GeoPoint   `json:"geo_point"`
	Phases            []ServicePhase   `json:"phases"`
}

type MinimalServiceInfo struct {
	Name              string
	Duration          int
	MinDuration       int
	MaxDuration       int
	Price             *currencyx.Price
	PriceType         types.PriceType
	FormattedLocation string
	PriceOverrides    []ServicePriceOverride
}

type ServicesGroupedByCategoriesForCalendar struct {
	Id       *int              `json:"id"`
	Name     *string           `json:"name"`
	Services []CalendarService `json:"services"`
}

type CalendarService struct {
	Id              int               `json:"id"`
	Name            string            `json:"name"`
	Duration        int               `json:"duration"`
	Price           *currencyx.Price  `json:"price"`
	PriceType       types.PriceType   `json:"price_type"`
	Color           string            `json:"color"`
	BookingType     types.BookingType `json:"booking_type"`
	MaxParticipants int               `json:"max_participants"`
	EmployeeIds     []int             `json:"employee_ids"`
}

type EmployeeService struct {
	MerchantId      uuid.UUID
	EmployeeId      int
	ServiceId       int
	Duration        *int
	PricePerPerson  *currencyx.Price
	PriceType       *types.PriceType
	MinParticipants *int
	MaxParticipants *int
	BufferTime      *int
}

type EmployeeServiceSettings struct {
	EmployeeId      int                    `db:"id"`
	FirstName       *string                `db:"first_name"`
	LastName        *string                `db:"last_name"`
	Role            types.EmployeeRole     `db:"role"`
	AvatarImageId   *uuid.UUID             `db:"avatar_image_id"`
	IsAssigned      bool                   `db:"is_assigned"`
	Duration        *int                   `db:"duration"`
	PricePerPerson  *currencyx.Price       `db:"price_per_person"`
	PriceType       *types.PriceType       `db:"price_type"`
	MinParticipants *int                   `db:"min_participants"`
	MaxParticipants *int                   `db:"max_participants"`
	BufferTime      *int                   `db:"buffer_time"`
	PhaseOverrides  []EmployeeServicePhase `db:"-"`
}

type EmployeeServicePhase struct {
	EmployeeId     int
	ServiceId      int
	ServicePhaseId int
	Duration       int
}

type ServicePriceOverride struct {
	Price     *currencyx.Price `json:"price_per_person"`
	PriceType *types.PriceType `json:"price_type"`
}

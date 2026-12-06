package merchant

import (
	"context"
	"fmt"
	"slices"
	"time"

	"github.com/bojanz/currency"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
	"github.com/miketsu-inc/reservations/backend/pkg/timeutil"
	"github.com/miketsu-inc/reservations/backend/pkg/validate"
)

type Service struct {
	bookingRepo     domain.BookingRepository
	catalogRepo     domain.CatalogRepository
	locationRepo    domain.LocationRepository
	merchantRepo    domain.MerchantRepository
	customerRepo    domain.CustomerRepository
	blockedTimeRepo domain.BlockedTimeRepository
	teamRepo        domain.TeamRepository
	imageRepo       domain.ImageRepository
	txManager       db.TransactionManager
}

func NewService(booking domain.BookingRepository, catalog domain.CatalogRepository, location domain.LocationRepository, merchant domain.MerchantRepository,
	customer domain.CustomerRepository, blockedTime domain.BlockedTimeRepository, team domain.TeamRepository, image domain.ImageRepository,
	txManager db.TransactionManager) *Service {
	return &Service{
		bookingRepo:     booking,
		catalogRepo:     catalog,
		locationRepo:    location,
		merchantRepo:    merchant,
		customerRepo:    customer,
		blockedTimeRepo: blockedTime,
		teamRepo:        team,
		imageRepo:       image,
		txManager:       txManager,
	}
}

func (s *Service) Delete(ctx context.Context) error {
	actor := actor.MustGetFromContext(ctx)

	err := s.merchantRepo.DeleteMerchant(ctx, actor.EmployeeId, actor.MerchantId)
	if err != nil {
		return fmt.Errorf("error while deleting merchant: %s", err.Error())
	}

	return nil
}

type UpdateNameInput struct {
	Name string
}

func (s *Service) UpdateName(ctx context.Context, input UpdateNameInput) error {
	actor := actor.MustGetFromContext(ctx)

	urlName, err := validate.MerchantNameToUrlName(input.Name)
	if err != nil {
		return apperr.Wrap(ErrInvalidMerchantUrl, err).With("merchant_url", urlName)
	}

	currentURL, err := s.merchantRepo.GetMerchantUrlName(ctx, actor.MerchantId)
	if err != nil {
		return err
	}

	if urlName != currentURL {
		unique, err := s.merchantRepo.IsMerchantUrlUnique(ctx, urlName)
		if err != nil {
			return err
		}

		if !unique {
			return apperr.Wrap(ErrMerchantUrlNotUnique, nil).With("merchant_url", urlName)
		}
	}

	err = s.merchantRepo.ChangeMerchantNameAndURL(ctx, actor.MerchantId, input.Name, urlName)
	if err != nil {
		return err
	}

	return nil
}

func getPeriodDates(now time.Time, period int, timezone *time.Location) (time.Time, time.Time, time.Time) {
	localNow := now.In(timezone)
	periodEnd := time.Date(localNow.Year(), localNow.Month(), localNow.Day(), 0, 0, 0, 0, timezone)

	// -1 because the last date is the current date in the requested timezone.
	currPeriodStart := periodEnd.AddDate(0, 0, -(period - 1))
	prevPeriodStart := currPeriodStart.AddDate(0, 0, -period)

	return currPeriodStart, periodEnd, prevPeriodStart
}

func fillRevenueMissingDays(revenue []domain.RevenueStat, periodStart time.Time, periodEnd time.Time,
	currencyCode string) ([]domain.RevenueStat, error) {

	zeroAmount, err := currency.NewAmount("0", currencyCode)
	if err != nil {
		return nil, fmt.Errorf("format dashboard revenue zero: %w", err)
	}

	revenueByDay := make(map[string]domain.RevenueStat, len(revenue))
	for _, stat := range revenue {
		revenueByDay[stat.Day.Format(time.DateOnly)] = stat
	}

	completeRevenue := make([]domain.RevenueStat, 0)
	for day := periodStart; !day.After(periodEnd); day = day.AddDate(0, 0, 1) {
		stat, ok := revenueByDay[day.Format(time.DateOnly)]
		if !ok {
			stat = domain.RevenueStat{Value: currencyx.Price{Amount: zeroAmount}}
		}

		stat.Day = day
		completeRevenue = append(completeRevenue, stat)
	}

	return completeRevenue, nil
}

type GetDashboardStatisticsResult struct {
	PeriodStart time.Time
	PeriodEnd   time.Time
	Statistics  domain.DashboardStatistics
}

func (s *Service) GetDashboardStatistics(ctx context.Context, period int, timezone *time.Location) (GetDashboardStatisticsResult, error) {
	actor := actor.MustGetFromContext(ctx)

	now := time.Now()
	currPeriodStart, periodEnd, prevPeriodStart := getPeriodDates(now, period, timezone)

	statistics, err := s.merchantRepo.GetDashboardStats(ctx, actor.MerchantId, permission.For(actor).ViewFilter(permission.Bookings), currPeriodStart.UTC(), now.UTC(), prevPeriodStart.UTC())
	if err != nil {
		return GetDashboardStatisticsResult{}, err
	}

	return GetDashboardStatisticsResult{
		PeriodStart: currPeriodStart,
		PeriodEnd:   periodEnd,
		Statistics:  statistics,
	}, nil
}

func (s *Service) GetDashboardRevenue(ctx context.Context, period int, timezone *time.Location) (domain.DashboardRevenue, error) {
	actor := actor.MustGetFromContext(ctx)

	now := time.Now()
	currPeriodStart, periodEnd, _ := getPeriodDates(now, period, timezone)

	revenue, err := s.merchantRepo.GetRevenueStats(ctx, actor.MerchantId, permission.For(actor).ViewFilter(permission.Bookings), currPeriodStart.UTC(), now.UTC(), timezone)
	if err != nil {
		return domain.DashboardRevenue{}, err
	}

	currencyCode := actor.CurrencyCode
	if len(revenue) != 0 {
		currencyCode = revenue[0].Value.CurrencyCode()
	}

	completeRevenue, err := fillRevenueMissingDays(revenue, currPeriodStart, periodEnd, currencyCode)
	if err != nil {
		return domain.DashboardRevenue{}, err
	}

	return domain.DashboardRevenue{
		PeriodStart: currPeriodStart,
		PeriodEnd:   periodEnd,
		Revenue:     completeRevenue,
	}, nil
}

type CheckUrlInput struct {
	Name string
}

func (s *Service) CheckUrl(ctx context.Context, input CheckUrlInput) (string, error) {
	urlName, err := validate.MerchantNameToUrlName(input.Name)
	if err != nil {
		return "", apperr.Wrap(ErrInvalidMerchantUrl, err).With("merchant_url", urlName)
	}

	unique, err := s.merchantRepo.IsMerchantUrlUnique(ctx, urlName)
	if err != nil {
		return "", err
	}

	if !unique {
		return "", apperr.Wrap(ErrMerchantUrlNotUnique, nil).With("merchant_url", urlName)
	}

	return urlName, nil
}

func (s *Service) GetMerchantProfileSettings(ctx context.Context) (domain.MerchantProfileSettings, error) {
	actor := actor.MustGetFromContext(ctx)

	settings, err := s.merchantRepo.GetMerchantProfileSettings(ctx, actor.MerchantId)
	if err != nil {
		return domain.MerchantProfileSettings{}, err
	}

	return settings, nil
}

func (s *Service) UpdateMerchantProfileSettings(ctx context.Context, settings domain.MerchantProfileSettings) error {
	actor := actor.MustGetFromContext(ctx)

	precision, ok := currencyx.Precision(settings.CurrencyCode)
	if !ok {
		return ErrUnsupportedCurrency
	}

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return err
	}

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		if err := s.merchantRepo.WithTx(tx).UpdateMerchantProfileSettings(ctx, actor.MerchantId, settings); err != nil {
			return err
		}

		if settings.CurrencyCode != actor.CurrencyCode {
			if err := s.merchantRepo.WithTx(tx).RoundPrices(ctx, actor.MerchantId, precision); err != nil {
				return err
			}
		}

		return s.locationRepo.WithTx(tx).UpdateParkingInfo(ctx, location.Id, actor.MerchantId, settings.ParkingInfo)
	})
}

type PriceChange struct {
	OldPrice  currencyx.FormattedPrice
	NewPrice  currencyx.FormattedPrice
	IsRounded bool
}

type EmployeePriceChange struct {
	EmployeeId    int
	FirstName     string
	LastName      string
	AvatarImageId *uuid.UUID
	PriceChange
}

type ServicePriceChange struct {
	ServiceId int
	Name      string
	// nil when only team members have a price, like for a free service
	Price          *PriceChange
	EmployeePrices []EmployeePriceChange
}

type CurrencyChangePreview struct {
	RoundedCount int
	Services     []ServicePriceChange
}

func (s *Service) GetCurrencyChangePreview(ctx context.Context, currencyCode string) (CurrencyChangePreview, error) {
	actor := actor.MustGetFromContext(ctx)

	precision, ok := currencyx.Precision(currencyCode)
	if !ok {
		return CurrencyChangePreview{}, ErrUnsupportedCurrency
	}

	prices, err := s.merchantRepo.GetPricesForCurrencyChange(ctx, actor.MerchantId, precision)
	if err != nil {
		return CurrencyChangePreview{}, err
	}

	preview := CurrencyChangePreview{Services: []ServicePriceChange{}}

	for _, price := range prices {
		oldPrice, err := currency.NewAmount(price.OldPrice, actor.CurrencyCode)
		if err != nil {
			return CurrencyChangePreview{}, fmt.Errorf("error while creating old price: %w", err)
		}

		newPrice, err := currency.NewAmount(price.NewPrice, currencyCode)
		if err != nil {
			return CurrencyChangePreview{}, fmt.Errorf("error while creating new price: %w", err)
		}

		change := PriceChange{
			OldPrice:  currencyx.FormattedPrice{Amount: oldPrice},
			NewPrice:  currencyx.FormattedPrice{Amount: newPrice},
			IsRounded: price.IsRounded,
		}

		if price.IsRounded {
			preview.RoundedCount++
		}

		last := len(preview.Services) - 1
		if last < 0 || preview.Services[last].ServiceId != price.ServiceId {
			preview.Services = append(preview.Services, ServicePriceChange{
				ServiceId:      price.ServiceId,
				Name:           price.ServiceName,
				EmployeePrices: []EmployeePriceChange{},
			})
			last++
		}

		service := &preview.Services[last]

		if price.EmployeeId == nil {
			service.Price = &change
			continue
		}

		service.EmployeePrices = append(service.EmployeePrices, EmployeePriceChange{
			EmployeeId:    *price.EmployeeId,
			FirstName:     price.FirstName,
			LastName:      price.LastName,
			AvatarImageId: price.AvatarImageId,
			PriceChange:   change,
		})
	}

	return preview, nil
}

func (s *Service) GetSchedulingSettings(ctx context.Context) (domain.SchedulingSettings, error) {
	actor := actor.MustGetFromContext(ctx)

	settings, err := s.merchantRepo.GetSchedulingSettings(ctx, actor.MerchantId)
	if err != nil {
		return domain.SchedulingSettings{}, err
	}

	return settings, nil
}

func (s *Service) UpdateSchedulingSettings(ctx context.Context, settings domain.SchedulingSettings) error {
	actor := actor.MustGetFromContext(ctx)

	if err := s.merchantRepo.UpdateSchedulingSettings(ctx, actor.MerchantId, settings); err != nil {
		return fmt.Errorf("error while updating scheduling settings: %w", err)
	}

	return nil
}

func (s *Service) GetBusinessHoursSettings(ctx context.Context) (domain.BusinessHours, error) {
	actor := actor.MustGetFromContext(ctx)

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return nil, err
	}

	businessHours, err := s.merchantRepo.GetBusinessHours(ctx, actor.MerchantId, location.Id)
	if err != nil {
		return nil, err
	}

	return businessHours, nil
}

func (s *Service) UpdateBusinessHoursSettings(ctx context.Context, businessHours domain.BusinessHours) error {
	actor := actor.MustGetFromContext(ctx)

	if err := validateBusinessHours(businessHours); err != nil {
		return err
	}

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return err
	}

	err = s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		err := s.merchantRepo.WithTx(tx).DeleteOutdatedBusinessHours(ctx, location.Id, businessHours)
		if err != nil {
			return err
		}

		err = s.merchantRepo.WithTx(tx).NewBusinessHours(ctx, location.Id, businessHours)
		if err != nil {
			return err
		}

		return nil
	})
	if err != nil {
		return fmt.Errorf("error while updating business hours: %w", err)
	}

	return nil
}

func validateBusinessHours(businessHours domain.BusinessHours) error {
	for day, slots := range businessHours {
		sorted := slices.Clone(slots)
		slices.SortFunc(sorted, func(a, b domain.TimeSlot) int {
			return a.StartTime.Compare(b.StartTime)
		})

		var prevEnd time.Time
		for i, slot := range sorted {
			// any fixed date works, On only gives it a day for midnight to roll over into
			start, end := slot.On(2000, time.January, 1, time.UTC)
			if !end.After(start) {
				return apperr.Wrap(ErrInvalidBusinessHoursRange, nil).With("day_of_week", day)
			}

			if i > 0 && prevEnd.After(start) {
				return apperr.Wrap(ErrOverlappingBusinessHours, nil).With("day_of_week", day)
			}

			prevEnd = end
		}
	}

	return nil
}

func (s *Service) GetNormalizedBusinessHours(ctx context.Context) (domain.BusinessHours, error) {
	actor := actor.MustGetFromContext(ctx)

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return nil, err
	}

	businessHours, err := s.merchantRepo.GetNormalizedBusinessHours(ctx, actor.MerchantId, location.Id)
	if err != nil {
		return domain.BusinessHours{}, err
	}

	return businessHours, nil
}

type GetNormalizedBusinessHoursPublicInput struct {
	MerchantUrl string
	LocationId  int
}

func (s *Service) GetNormalizedBusinessHoursPublic(ctx context.Context, input GetNormalizedBusinessHoursPublicInput) (domain.BusinessHours, error) {
	merchantId, err := s.merchantRepo.GetMerchantIdByUrlName(ctx, input.MerchantUrl)
	if err != nil {
		return domain.BusinessHours{}, err
	}

	businessHours, err := s.merchantRepo.GetNormalizedBusinessHours(ctx, merchantId, input.LocationId)
	if err != nil {
		return domain.BusinessHours{}, err
	}

	return businessHours, nil
}

func (s *Service) GetCalendarEvents(ctx context.Context, startDate, endDate time.Time, timezone *time.Location) (domain.CalendarEvents, error) {
	actor := actor.MustGetFromContext(ctx)

	dateRange := timeutil.NewDateRange(startDate, endDate, timezone)

	can := permission.For(actor)

	var events domain.CalendarEvents
	var err error

	events.Bookings, err = s.bookingRepo.GetBookingsForCalendar(ctx, actor.MerchantId, can.ViewFilter(permission.Bookings), dateRange.StartTime, dateRange.EndTime)
	if err != nil {
		return domain.CalendarEvents{}, err
	}

	events.BlockedTimes, err = s.blockedTimeRepo.GetBlockedTimesForCalendar(ctx, actor.MerchantId, can.ViewFilter(permission.BlockedTimes),
		dateRange.StartTime, dateRange.EndTime, dateRange.StartDay, dateRange.EndDay)
	if err != nil {
		return domain.CalendarEvents{}, err
	}

	return events, nil
}

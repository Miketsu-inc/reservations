package booking

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/bojanz/currency"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/jwt"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/args"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	"github.com/miketsu-inc/reservations/backend/internal/service/email"
	"github.com/miketsu-inc/reservations/backend/internal/service/merchant"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/internal/utils"
	"github.com/miketsu-inc/reservations/backend/pkg/assert"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
	"github.com/miketsu-inc/reservations/backend/pkg/queue"
	"github.com/miketsu-inc/reservations/backend/pkg/timeutil"
	"github.com/miketsu-inc/reservations/backend/pkg/validate"
	"github.com/riverqueue/river"
	"github.com/teambition/rrule-go"
)

type Service struct {
	bookingRepo     domain.BookingRepository
	catalogRepo     domain.CatalogRepository
	merchantRepo    domain.MerchantRepository
	locationRepo    domain.LocationRepository
	teamRepo        domain.TeamRepository
	userRepo        domain.UserRepository
	customerRepo    domain.CustomerRepository
	blockedTimeRepo domain.BlockedTimeRepository
	imageRepo       domain.ImageRepository
	reviewRepo      domain.ReviewRepository
	mailer          *email.Service
	enqueuer        queue.Enqueuer
	txManager       db.TransactionManager
}

func NewService(booking domain.BookingRepository, catalog domain.CatalogRepository, merchant domain.MerchantRepository,
	location domain.LocationRepository, team domain.TeamRepository, user domain.UserRepository, customer domain.CustomerRepository,
	blockedTime domain.BlockedTimeRepository, image domain.ImageRepository, review domain.ReviewRepository, mailer *email.Service, enqueuer queue.Enqueuer,
	txManager db.TransactionManager) *Service {
	return &Service{
		bookingRepo:     booking,
		catalogRepo:     catalog,
		merchantRepo:    merchant,
		locationRepo:    location,
		teamRepo:        team,
		userRepo:        user,
		customerRepo:    customer,
		blockedTimeRepo: blockedTime,
		imageRepo:       image,
		reviewRepo:      review,
		mailer:          mailer,
		enqueuer:        enqueuer,
		txManager:       txManager,
	}
}

func (s *Service) SetEnqueuer(client queue.Enqueuer) {
	s.enqueuer = client
}

func (s *Service) getBookingForActor(ctx context.Context, actor actor.EmployeeContext, bookingId int) (domain.Booking, error) {
	booking, err := s.bookingRepo.GetBooking(ctx, bookingId)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.Booking{}, ErrBookingNotFound
		}

		return domain.Booking{}, err
	}

	if !booking.IsOwnedByMerchant(actor.MerchantId) {
		return domain.Booking{}, ErrBookingNotFound
	}

	can := permission.For(actor)

	var canEdit bool

	// Unassigned bookings are only editable by those who can edit everyone's
	if booking.EmployeeId != nil {
		canEdit = can.Edit(permission.Bookings, *booking.EmployeeId)
	} else {
		canEdit = can.EditAll(permission.Bookings)
	}

	if !canEdit {
		return domain.Booking{}, ErrBookingNotFound
	}

	return booking, nil
}

func (s *Service) checkEmployeeDoesService(ctx context.Context, merchantId uuid.UUID, serviceId int, employeeId int) error {
	employeeIds, err := s.catalogRepo.GetEmployeeIdsForService(ctx, merchantId, serviceId)
	if err != nil {
		return err
	}

	if !slices.Contains(employeeIds, employeeId) {
		return ErrEmployeeNotAssignedToService
	}

	return nil
}

func (s *Service) GetByMerchant(ctx context.Context, bookingId int) (domain.BookingForCalendar, error) {
	actor := actor.MustGetFromContext(ctx)

	booking, err := s.bookingRepo.GetBookingForCalendar(ctx, actor.MerchantId, permission.For(actor).ViewFilter(permission.Bookings), bookingId)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.BookingForCalendar{}, ErrBookingNotFound
		}

		return domain.BookingForCalendar{}, err
	}

	return booking, nil
}

func (s *Service) newBooking(ctx context.Context, tx pgx.Tx, booking domain.Booking, participants []domain.BookingParticipant,
	service domain.Service) (int, error) {
	bookingId, err := s.bookingRepo.WithTx(tx).NewBooking(ctx, booking)
	if err != nil {
		return 0, err
	}

	bookingPhases := service.CalculateNewBookingPhases(bookingId, booking.FromDate)

	for i := range participants {
		participants[i].BookingId = bookingId
	}

	err = s.bookingRepo.WithTx(tx).NewBookingPhases(ctx, bookingPhases)
	if err != nil {
		return 0, err
	}

	err = s.bookingRepo.WithTx(tx).NewBookingParticipants(ctx, booking.MerchantId, participants)
	if err != nil {
		return 0, err
	}

	if booking.EmployeeId != nil {
		_, err = s.enqueuer.InsertTx(ctx, tx, args.SyncNewBooking{
			BookingId: bookingId,
		}, nil)
		if err != nil {
			return 0, err
		}
	}

	return bookingId, nil
}

func getNewBookingStatus(approvalPolicy types.ApprovalType, isNewCustomer bool) (types.BookingStatus, error) {
	var status types.BookingStatus

	switch approvalPolicy {
	case types.ApprovalTypeAuto:
		status = types.BookingStatusConfirmed
	case types.ApprovalTypeManual:
		status = types.BookingStatusBooked
	case types.ApprovalTypeManualForNew:
		if isNewCustomer {
			status = types.BookingStatusBooked
		} else {
			status = types.BookingStatusConfirmed
		}
	default:
		return types.BookingStatus{}, fmt.Errorf("invalid approval policy for merchant")
	}

	return status, nil
}

func (s *Service) assignEmployee(ctx context.Context, tx pgx.Tx, merchantId uuid.UUID, locationId int, serviceId int, employeeId *int, fromDate time.Time, bookingSettings domain.MerchantBookingSettings, merchantTz *time.Location) (int, domain.Service, error) {
	var employeeIds []int
	if employeeId != nil {
		employeeIds = []int{*employeeId}
	} else {
		var err error
		employeeIds, err = s.catalogRepo.WithTx(tx).GetEmployeeIdsForService(ctx, merchantId, serviceId)
		if err != nil {
			return 0, domain.Service{}, err
		}
	}

	if len(employeeIds) == 0 {
		return 0, domain.Service{}, ErrEmployeeNotFoundForService
	}

	businessHours, err := s.merchantRepo.GetBusinessHours(ctx, merchantId, locationId)
	if err != nil {
		return 0, domain.Service{}, err
	}

	dayOfWeek := int(fromDate.In(merchantTz).Weekday())
	bookingDayBusinessHours := businessHours[dayOfWeek]

	bookingDay := fromDate.In(merchantTz)
	dateRange := timeutil.NewDateRange(bookingDay, bookingDay.AddDate(0, 0, 1), merchantTz)
	now := time.Now().In(time.UTC)

	empServices, err := s.catalogRepo.WithTx(tx).GetServiceWithPhasesForEmployees(ctx, serviceId, employeeIds)
	if err != nil {
		return 0, domain.Service{}, err
	}

	reservedByEmp, err := s.bookingRepo.WithTx(tx).GetReservedTimesByEmployees(ctx, merchantId, locationId, employeeIds, dateRange.StartTime, dateRange.EndTime)
	if err != nil {
		return 0, domain.Service{}, err
	}

	blockedByEmp, err := s.blockedTimeRepo.WithTx(tx).GetBlockedTimesByEmployees(ctx, merchantId, employeeIds,
		dateRange.StartTime, dateRange.EndTime, dateRange.StartDay, dateRange.EndDay)
	if err != nil {
		return 0, domain.Service{}, err
	}

	for _, empId := range employeeIds {
		empService := empServices[empId]

		reserved := reservedByEmp[empId]
		blocked := blockedByEmp[empId]

		empBufferTime := merchant.ResolveEmployeeBufferTime(empService, bookingSettings.BufferTime)

		// TODO: decide what to do with isValidBookingSlot as it was replaced here
		// due to it not being able to validate if the booking slot even existed
		availableStarts := merchant.CalculateAvailableTimes(reserved, blocked, empService.Phases, empService.Duration,
			empBufferTime, bookingSettings.BookingWindowMin, bookingSettings.BookingWindowMax, bookingDay, bookingDayBusinessHours, now, merchantTz)

		for _, availableStart := range availableStarts {
			if availableStart.Equal(fromDate) {
				return empId, empService, nil
			}
		}
	}

	return 0, domain.Service{}, ErrTimeIsNotAvailable
}

type CreateByCustomerInput struct {
	MerchantName string
	ServiceId    int
	LocationId   int
	StartsAt     time.Time
	CustomerNote string
	// nil if no-preference is selected for 1-on-1 bookings
	EmployeeId *int
	// only present on group bookings
	BookingId *int
}

func (s *Service) CreateByCustomer(ctx context.Context, input CreateByCustomerInput) error {
	userId := jwt.MustGetUserIDFromContext(ctx)

	merchantId, err := s.merchantRepo.GetMerchantIdByUrlName(ctx, input.MerchantName)
	if err != nil {
		return err
	}

	merchantTz, err := s.merchantRepo.GetMerchantTimezone(ctx, merchantId)
	if err != nil {
		return err
	}

	bookingSettings, err := s.merchantRepo.GetBookingSettingsByMerchantAndService(ctx, merchantId, input.ServiceId)
	if err != nil {
		return err
	}

	service, err := s.catalogRepo.GetServiceWithPhases(ctx, input.ServiceId, merchantId)
	if err != nil {
		return err
	}

	if !service.IsActive {
		return ErrBookingInactiveService
	}

	fromDate := input.StartsAt.UTC()

	customerId, err := uuid.NewV7()
	if err != nil {
		return fmt.Errorf("unexpected error during creating customer id: %w", err)
	}

	isGroupBooking := input.BookingId != nil

	if !isGroupBooking && service.IsGroupService() {
		return validate.NewError("group services require a booking id")
	}

	if isGroupBooking && !service.IsGroupService() {
		return validate.NewError("appointments cannot have a booking id")
	}

	err = s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		customerId, isBlacklisted, isNewCustomer, err := s.customerRepo.WithTx(tx).NewCustomerFromUser(ctx, customerId, merchantId, userId)
		if err != nil {
			return err
		}

		if isBlacklisted {
			return ErrCustomerIsBlacklisted
		}

		bookingStatus, err := getNewBookingStatus(bookingSettings.ApprovalPolicy, isNewCustomer)
		if err != nil {
			return err
		}

		var bookingId int

		if isGroupBooking {
			bookingId = *input.BookingId

			booking, err := s.bookingRepo.WithTx(tx).GetBooking(ctx, bookingId)
			if err != nil {
				return err
			}

			if !booking.IsGroupBooking() || booking.MerchantId != merchantId || booking.LocationId != input.LocationId ||
				booking.ServiceId == nil || *booking.ServiceId != input.ServiceId || !booking.FromDate.Equal(fromDate) {
				return fmt.Errorf("booking does not match the requested merchant, service, location, or time")
			}

			err = booking.CanBookGroup(bookingSettings.BookingWindowMin, bookingSettings.BookingWindowMax)
			if err != nil {
				return err
			}

			updated, err := s.bookingRepo.WithTx(tx).UpdateParticipantCountBatch(ctx, []int{booking.Id}, []int{1})
			if err != nil {
				return err
			}

			if len(updated) != 1 {
				return ErrTimeIsNotAvailable
			}

			newTotalPrice, err := booking.TotalPrice.Add(booking.PricePerPerson.Amount)
			if err != nil {
				return err
			}

			err = s.bookingRepo.WithTx(tx).UpdateBookingTotalPriceBatch(ctx, []int{bookingId}, []currencyx.Price{{Amount: newTotalPrice}})
			if err != nil {
				return err
			}

			participants := []domain.BookingParticipant{{
				Status:       bookingStatus,
				BookingId:    bookingId,
				CustomerId:   &customerId,
				CustomerNote: &input.CustomerNote,
			}}

			err = s.bookingRepo.WithTx(tx).NewBookingParticipants(ctx, merchantId, participants)
			if err != nil {
				return err
			}

		} else {
			assignedEmpId, assignedService, err := s.assignEmployee(ctx, tx, merchantId, input.LocationId, input.ServiceId, input.EmployeeId,
				fromDate, bookingSettings, merchantTz)
			if err != nil {
				return err
			}

			duration := time.Duration(assignedService.Duration) * time.Minute
			toDate := fromDate.Add(duration)

			price, err := s.preventNilBookingPrice(ctx, merchantId, assignedService.Price)
			if err != nil {
				return err
			}

			location, err := s.locationRepo.GetLocation(ctx, input.LocationId, merchantId)
			if err != nil {
				return err
			}

			booking := domain.Booking{
				Status:              bookingStatus,
				BookingType:         types.BookingTypeAppointment,
				MerchantId:          merchantId,
				EmployeeId:          &assignedEmpId,
				ServiceId:           &input.ServiceId,
				LocationId:          input.LocationId,
				FromDate:            fromDate,
				ToDate:              toDate,
				ServiceName:         assignedService.Name,
				PricePerPerson:      price,
				TotalPrice:          price,
				PriceType:           assignedService.PriceType,
				FormattedLocation:   location.FormattedLocation,
				MinParticipants:     1,
				MaxParticipants:     1,
				CurrentParticipants: 1,
			}

			participants := []domain.BookingParticipant{{
				Status:       bookingStatus,
				CustomerId:   &customerId,
				CustomerNote: &input.CustomerNote,
			}}

			bookingId, err = s.newBooking(ctx, tx, booking, participants, assignedService)
			if err != nil {
				return err
			}
		}

		err = s.scheduleNewBookingEmails(ctx, tx, []uuid.UUID{customerId}, []types.BookingStatus{bookingStatus}, bookingId, fromDate, args.ConfirmedViaAuto, false)
		if err != nil {
			return err
		}

		return nil
	})
	if err != nil {
		return fmt.Errorf("error creating new booking by customer: %s", err.Error())
	}

	return nil
}

func (s *Service) CancelByCustomer(ctx context.Context, bookingId int) error {
	userId := jwt.MustGetUserIDFromContext(ctx)

	booking, err := s.bookingRepo.GetBooking(ctx, bookingId)
	if err != nil {
		return err
	}

	cancelDeadline, err := s.bookingRepo.GetBookingCancelDeadline(ctx, booking.Id)
	if err != nil {
		return err
	}

	latestCancelTime := booking.FromDate.Add(-time.Duration(cancelDeadline) * time.Minute)

	err = booking.CanCancelWithDeadline(latestCancelTime)
	if err != nil {
		return ErrBookingCancelDeadlinePassed
	}

	bookingParticipant, err := s.bookingRepo.GetBookingParticipantByUser(ctx, booking.Id, userId)
	if err != nil {
		return err
	}

	err = bookingParticipant.CanModify()
	if err != nil {
		return ErrBookingCannotBeModified
	}

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		err = s.bookingRepo.WithTx(tx).UpdateParticipantStatus(ctx, booking.Id, bookingParticipant.Id, types.BookingStatusCancelled)
		if err != nil {
			return err
		}

		if booking.IsGroupBooking() {
			newTotalPrice, err := booking.TotalPrice.Sub(booking.PricePerPerson.Amount)
			if err != nil {
				return fmt.Errorf("failed to calculate total price: %w", err)
			}

			err = s.bookingRepo.WithTx(tx).UpdateBookingTotalPriceBatch(ctx, []int{booking.Id}, []currencyx.Price{{Amount: newTotalPrice}})
			if err != nil {
				return err
			}

			updated, err := s.bookingRepo.WithTx(tx).UpdateParticipantCountBatch(ctx, []int{booking.Id}, []int{-1})
			if err != nil {
				return err
			}

			if len(updated) != 1 {
				return fmt.Errorf("participant count could not be updated")
			}

		} else {
			err = s.bookingRepo.WithTx(tx).UpdateBookingStatus(ctx, booking.MerchantId, booking.Id, types.BookingStatusCancelled)
			if err != nil {
				return err
			}

			_, err = s.enqueuer.InsertTx(ctx, tx, args.SyncDeleteBooking{
				BookingId: booking.Id,
			}, nil)
			if err != nil {
				return err
			}
		}

		return nil
	})
}

// prevent null booking price to avoid a lot of headaches
func (s *Service) preventNilBookingPrice(ctx context.Context, merchantId uuid.UUID, price *currencyx.Price) (currencyx.Price, error) {
	var outPrice currencyx.Price

	if price == nil {
		var curr string
		if actor, ok := actor.GetFromContext(ctx); ok && actor.MerchantId == merchantId {
			curr = actor.CurrencyCode
		} else {
			var err error
			curr, err = s.merchantRepo.GetMerchantCurrency(ctx, merchantId)
			if err != nil {
				return currencyx.Price{}, err
			}
		}

		zeroAmount, err := currency.NewAmount("0", curr)
		if err != nil {
			return currencyx.Price{}, fmt.Errorf("error while creating new amount: %s", err.Error())
		}

		outPrice = currencyx.Price{Amount: zeroAmount}
	} else {
		outPrice = *price
	}

	return outPrice, nil
}

func parseRrule(rruleInput RecurringRuleInput, dStart time.Time) (*rrule.RRule, error) {
	var freq rrule.Frequency

	switch strings.ToUpper(rruleInput.Frequency) {
	case "DAILY":
		freq = rrule.DAILY
	case "WEEKLY":
		freq = rrule.WEEKLY
	case "MONTHLY":
		freq = rrule.MONTHLY
	default:
		return nil, fmt.Errorf("recurring rule frequency is invalid")
	}

	if rruleInput.Interval < 1 {
		return nil, fmt.Errorf("recurring rule interval must be positive")
	}

	untilDate, err := time.ParseInLocation(time.DateOnly, rruleInput.UntilDate, dStart.Location())
	if err != nil {
		return nil, fmt.Errorf("until date could not be converted to time: %s", err.Error())
	}

	until := time.Date(
		untilDate.Year(),
		untilDate.Month(),
		untilDate.Day(),
		dStart.Hour(),
		dStart.Minute(),
		dStart.Second(),
		0,
		dStart.Location(),
	)
	if until.Before(dStart) {
		return nil, fmt.Errorf("recurring rule must end on or after the first booking")
	}

	var weekdays []rrule.Weekday

	for _, wkd := range rruleInput.Weekdays {
		switch strings.ToUpper(wkd) {
		case rrule.MO.String():
			weekdays = append(weekdays, rrule.MO)
		case rrule.TU.String():
			weekdays = append(weekdays, rrule.TU)
		case rrule.WE.String():
			weekdays = append(weekdays, rrule.WE)
		case rrule.TH.String():
			weekdays = append(weekdays, rrule.TH)
		case rrule.FR.String():
			weekdays = append(weekdays, rrule.FR)
		case rrule.SA.String():
			weekdays = append(weekdays, rrule.SA)
		case rrule.SU.String():
			weekdays = append(weekdays, rrule.SU)
		default:
			return nil, fmt.Errorf("incorrect weekday")
		}
	}

	rrule, err := rrule.NewRRule(rrule.ROption{
		Freq:      freq,
		Dtstart:   dStart,
		Interval:  rruleInput.Interval,
		Byweekday: weekdays,
		Until:     until,
	})
	if err != nil {
		return nil, fmt.Errorf("error while creating rrule: %s", err.Error())
	}

	return rrule, nil
}

// series sends one email about the whole series instead of one about this booking
func (s *Service) scheduleNewBookingEmails(ctx context.Context, tx pgx.Tx, customers []uuid.UUID, statuses []types.BookingStatus, bookingId int, fromDate time.Time, confirmedVia args.ConfirmedVia, series bool) error {
	assert.True(len(customers) == len(statuses), "customers and statuses length shall be the same", len(customers), len(statuses))

	reminderDate := fromDate.Add(-24 * time.Hour)

	var statusConfirmedParams []river.InsertManyParams
	var pendingParams []river.InsertManyParams
	var reminderParams []river.InsertManyParams

	for i, customerId := range customers {
		if statuses[i] == types.BookingStatusConfirmed {
			statusConfirmedParams = append(statusConfirmedParams, river.InsertManyParams{
				Args: args.BookingConfirmationEmail{
					BookingId:  bookingId,
					CustomerId: customerId,
					Via:        confirmedVia,
					Series:     series,
				},
			})
		} else {
			pendingParams = append(pendingParams, river.InsertManyParams{
				Args: args.BookingPendingEmail{
					BookingId:       bookingId,
					CustomerId:      customerId,
					AddedByMerchant: confirmedVia == args.ConfirmedViaMerchant,
					Series:          series,
				},
			})
		}

		if reminderDate.After(time.Now().UTC()) {
			reminderParams = append(reminderParams, river.InsertManyParams{
				Args: args.BookingReminderEmail{
					BookingId:        bookingId,
					CustomerId:       customerId,
					ExpectedFromDate: fromDate,
				}, InsertOpts: &river.InsertOpts{
					ScheduledAt: reminderDate,
				},
			})
		}
	}

	if len(pendingParams) > 0 {
		_, err := s.enqueuer.InsertManyFastTx(ctx, tx, pendingParams)
		if err != nil {
			return fmt.Errorf("could not schedule booking pending email job: %w", err)
		}
	}

	if len(statusConfirmedParams) > 0 {
		_, err := s.enqueuer.InsertManyFastTx(ctx, tx, statusConfirmedParams)
		if err != nil {
			return fmt.Errorf("could not schedule booking status confirmed email: %w", err)
		}
	}

	if len(reminderParams) > 0 {
		_, err := s.enqueuer.InsertManyFastTx(ctx, tx, reminderParams)
		if err != nil {
			return fmt.Errorf("could not schedule booking reminder email job: %w", err)
		}
	}

	return nil
}

type CreateByMerchantInput struct {
	Customers    []CustomerInput
	ServiceId    int
	EmployeeId   int
	TimeStamp    time.Time
	MerchantNote *string
	IsRecurring  bool
	Rrule        *RecurringRuleInput
}

type CustomerInput struct {
	CustomerId  *uuid.UUID
	FirstName   *string
	LastName    *string
	Email       *string
	PhoneNumber *string
}

type RecurringRuleInput struct {
	Frequency string
	Interval  int
	Weekdays  []string
	UntilDate string
}

func (s *Service) CreateByMerchant(ctx context.Context, input CreateByMerchantInput) error {
	actor := actor.MustGetFromContext(ctx)

	if input.IsRecurring && input.Rrule == nil {
		return validate.NewError("recurrence_rule is required for recurring bookings")
	}

	if !permission.For(actor).Edit(permission.Bookings, input.EmployeeId) {
		return domain.ErrEmployeeAccessDenied
	}

	service, err := s.catalogRepo.GetServiceWithPhases(ctx, input.ServiceId, actor.MerchantId)
	if err != nil {
		return err
	}

	if err := s.checkEmployeeDoesService(ctx, actor.MerchantId, service.Id, input.EmployeeId); err != nil {
		return err
	}

	if !service.IsGroupService() && len(input.Customers) > 1 {
		return fmt.Errorf("appointments cannot have more than 1 customer")
	}

	if service.IsGroupService() && len(input.Customers) > service.MaxParticipants {
		return fmt.Errorf("customer count (%d) exceeds class limit of %d", len(input.Customers), service.MaxParticipants)
	}

	bookedLocation, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return err
	}

	price, err := s.preventNilBookingPrice(ctx, actor.MerchantId, service.Price)
	if err != nil {
		return err
	}

	var incomingCustomerIds []uuid.UUID
	var participantCount int

	var totalPrice currency.Amount

	isWalkIn := len(input.Customers) == 0

	if !isWalkIn {
		customerIdMap, err := s.getParticipants(ctx, actor.MerchantId, input.Customers)
		if err != nil {
			return err
		}

		for id := range customerIdMap {
			incomingCustomerIds = append(incomingCustomerIds, id)
		}

		participantCount = len(incomingCustomerIds)

		totalPrice, err = price.Mul(strconv.Itoa(participantCount))
		if err != nil {
			return fmt.Errorf("failed to calculate total price: %w", err)
		}
	} else {
		// walk-ins do not get a booking participant row but 1 person still attending the booking
		// group bookings can't have walk-ins
		if service.IsGroupService() {
			participantCount = 0

			totalPrice, err = currency.NewAmount("0", price.CurrencyCode())
			if err != nil {
				return fmt.Errorf("failed to calculate total price: %w", err)
			}
		} else {
			participantCount = 1

			totalPrice = price.Amount
		}
	}

	fromDate := input.TimeStamp.UTC()

	duration := service.GetTotalDuration()

	toDate := fromDate.Add(duration)

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		var bookingSeriesId *int
		var seriesOriginalDate *time.Time
		var occurrenceIndex *int
		var seriesVersion *int

		if input.IsRecurring && input.Rrule != nil {
			merchantTz := actor.Timezone

			// recurring bookings have to be stored in local time and converted to UTC during generation
			fromDateMerchantTz := fromDate.In(merchantTz)

			rrule, err := parseRrule(*input.Rrule, fromDateMerchantTz)
			if err != nil {
				return err
			}

			series, err := s.bookingRepo.WithTx(tx).NewBookingSeries(ctx, domain.BookingSeries{
				BookingType:         service.BookingType,
				MerchantId:          actor.MerchantId,
				EmployeeId:          &input.EmployeeId,
				ServiceId:           &service.Id,
				LocationId:          bookedLocation.Id,
				Rrule:               rrule.String(),
				Dstart:              fromDateMerchantTz,
				Timezone:            merchantTz.String(),
				IsActive:            true,
				ServiceName:         service.Name,
				PricePerPerson:      price,
				TotalPrice:          currencyx.Price{Amount: totalPrice},
				PriceType:           service.PriceType,
				FormattedLocation:   bookedLocation.FormattedLocation,
				MinParticipants:     service.MinParticipants,
				MaxParticipants:     service.MaxParticipants,
				CurrentParticipants: participantCount,
			})
			if err != nil {
				return err
			}

			seriesParticipants := make([]domain.BookingSeriesParticipant, len(incomingCustomerIds))
			for i, id := range incomingCustomerIds {
				seriesParticipants[i] = domain.BookingSeriesParticipant{
					BookingSeriesId: series.Id,
					CustomerId:      &id,
					IsActive:        true,
				}
			}

			_, err = s.bookingRepo.WithTx(tx).NewBookingSeriesParticipants(ctx, actor.MerchantId, seriesParticipants)
			if err != nil {
				return err
			}

			seriesPhases := make([]domain.BookingSeriesPhase, len(service.Phases))
			for i, p := range service.Phases {
				seriesPhases[i] = domain.BookingSeriesPhase{
					BookingSeriesId: series.Id,
					ServicePhaseId:  &p.Id,
					Name:            p.Name,
					Sequence:        p.Sequence,
					Duration:        p.Duration,
					PhaseType:       p.PhaseType,
				}
			}

			err = s.bookingRepo.WithTx(tx).NewBookingSeriesPhases(ctx, seriesPhases)
			if err != nil {
				return err
			}

			_, err = s.enqueuer.InsertTx(ctx, tx, args.BookingOccurrenceGenerator{
				BookingSeriesId: series.Id,
				GenerateFrom:    toDate,
			}, &river.InsertOpts{})
			if err != nil {
				return fmt.Errorf("error scheduling recurring booking generation: %w", err)
			}

			one := 1

			bookingSeriesId = &series.Id
			seriesOriginalDate = &fromDate
			occurrenceIndex = &one
			seriesVersion = &one
		}

		booking := domain.Booking{
			Status:              types.BookingStatusConfirmed,
			BookingType:         service.BookingType,
			IsRecurring:         input.IsRecurring,
			MerchantId:          actor.MerchantId,
			EmployeeId:          &input.EmployeeId,
			ServiceId:           &service.Id,
			LocationId:          bookedLocation.Id,
			BookingSeriesId:     bookingSeriesId,
			SeriesOriginalDate:  seriesOriginalDate,
			FromDate:            fromDate,
			ToDate:              toDate,
			ServiceName:         service.Name,
			PricePerPerson:      price,
			TotalPrice:          currencyx.Price{Amount: totalPrice},
			PriceType:           service.PriceType,
			FormattedLocation:   bookedLocation.FormattedLocation,
			MerchantNote:        input.MerchantNote,
			MinParticipants:     service.MinParticipants,
			MaxParticipants:     service.MaxParticipants,
			CurrentParticipants: participantCount,
			OccurrenceIndex:     occurrenceIndex,
			SeriesVersion:       seriesVersion,
		}

		participants := make([]domain.BookingParticipant, len(incomingCustomerIds))
		for i, id := range incomingCustomerIds {
			participants[i] = domain.BookingParticipant{
				Status:       types.BookingStatusConfirmed,
				CustomerId:   &id,
				CustomerNote: nil,
			}
		}

		bookingId, err := s.newBooking(ctx, tx, booking, participants, service)
		if err != nil {
			return fmt.Errorf("error during new booking creation: %s", err.Error())
		}

		if !isWalkIn {
			statuses := utils.RepeatSlice([]types.BookingStatus{types.BookingStatusConfirmed}, len(incomingCustomerIds))

			err = s.scheduleNewBookingEmails(ctx, tx, incomingCustomerIds, statuses, bookingId, fromDate, args.ConfirmedViaMerchant, input.IsRecurring)
			if err != nil {
				return err
			}
		}

		return nil
	})
}

// TODO: rename to something more expressive
// also I do not like that there is uuid generation and db insert in the middle of this
// also this should be in a transaction
// also we should check if each customer belongs to the merchant
func (s *Service) getParticipants(ctx context.Context, merchantId uuid.UUID, customers []CustomerInput) (map[uuid.UUID]struct{}, error) {
	customerIds := make(map[uuid.UUID]struct{})

	for _, c := range customers {
		if c.CustomerId != nil {
			customerIds[*c.CustomerId] = struct{}{}

		} else if c.FirstName != nil && c.LastName != nil {

			newId, err := uuid.NewV7()
			if err != nil {
				return map[uuid.UUID]struct{}{}, fmt.Errorf("error generating customer id: %s", err.Error())
			}

			if err := s.customerRepo.NewCustomer(ctx, merchantId, domain.Customer{
				Id:          newId,
				FirstName:   c.FirstName,
				LastName:    c.LastName,
				Email:       c.Email,
				PhoneNumber: c.PhoneNumber,
			}); err != nil {
				return map[uuid.UUID]struct{}{}, err
			}

			customerIds[newId] = struct{}{}
		}
	}

	return customerIds, nil
}

type participantChanges struct {
	ToInsert []uuid.UUID
	ToDelete []uuid.UUID
	ToKeep   []uuid.UUID
}

func detectParticipantChanges(existing []domain.BookingParticipant, incomingCustomerIds map[uuid.UUID]struct{}) (participantChanges, error) {
	var pc participantChanges

	existingMap := make(map[uuid.UUID]struct{}, len(existing))
	for _, p := range existing {
		// customerId can be nil in case of walk-ins
		if p.CustomerId != nil {
			existingMap[*p.CustomerId] = struct{}{}
		}
	}

	for id := range incomingCustomerIds {
		if _, ok := existingMap[id]; !ok {
			pc.ToInsert = append(pc.ToInsert, id)
		}
	}

	for id := range existingMap {
		if _, ok := incomingCustomerIds[id]; !ok {
			pc.ToDelete = append(pc.ToDelete, id)
		} else {
			pc.ToKeep = append(pc.ToKeep, id)
		}
	}

	return pc, nil
}

type seriesParticipantChanges struct {
	ToInsert []uuid.UUID
	ToDelete []uuid.UUID
	ToKeep   []uuid.UUID
}

func detectSeriesParticipantChanges(existing []domain.BookingParticipant, existingSeries []domain.BookingSeriesParticipant, incomingCustomerIds map[uuid.UUID]struct{}) (seriesParticipantChanges, error) {
	var spc seriesParticipantChanges

	existingMap := make(map[uuid.UUID]struct{}, len(existing))
	for _, p := range existing {
		// customerId can be nil in case of walk-ins
		if p.CustomerId != nil {
			existingMap[*p.CustomerId] = struct{}{}
		}
	}

	existingSeriesMap := make(map[uuid.UUID]struct{}, len(existingSeries))
	for _, sp := range existingSeries {
		if sp.CustomerId != nil {
			existingSeriesMap[*sp.CustomerId] = struct{}{}
		}
	}

	for id := range incomingCustomerIds {
		_, inCurrent := existingMap[id]
		_, inSeries := existingSeriesMap[id]

		if !inCurrent && !inSeries {
			spc.ToInsert = append(spc.ToInsert, id)
		}

		if inSeries {
			spc.ToKeep = append(spc.ToKeep, id)
		}
	}

	for id := range existingSeriesMap {
		if _, exists := incomingCustomerIds[id]; !exists {
			spc.ToDelete = append(spc.ToDelete, id)
		}
	}

	return spc, nil
}

type UpdateByMerchantInput struct {
	Customers       []CustomerInput
	TimeStamp       time.Time
	EmployeeId      int
	MerchantNote    *string
	BookingStatus   types.BookingStatus
	UpdateAllFuture bool
}

// TODO: moving a custom series with picked weekdays (BYDAY) to another weekday with UpdateAllFuture
// only changes DTSTART, so the following occurrences keep the old weekdays at the new time.
// Decide whether the picked weekdays should shift with the move.
func (s *Service) UpdateByMerchant(ctx context.Context, bookingId int, input UpdateByMerchantInput) error {
	actor := actor.MustGetFromContext(ctx)

	booking, err := s.getBookingForActor(ctx, actor, bookingId)
	if err != nil {
		return err
	}

	if !permission.For(actor).Edit(permission.Bookings, input.EmployeeId) {
		return domain.ErrEmployeeAccessDenied
	}

	if booking.EmployeeId == nil || *booking.EmployeeId != input.EmployeeId {
		// the service could have been deleted since, then there is no assignment to check
		if booking.ServiceId != nil {
			err = s.checkEmployeeDoesService(ctx, actor.MerchantId, *booking.ServiceId, input.EmployeeId)
		} else {
			_, err = s.teamRepo.GetEmployee(ctx, actor.MerchantId, input.EmployeeId)
		}
		if err != nil {
			return err
		}
	}

	if input.UpdateAllFuture && !booking.IsRecurring {
		return fmt.Errorf("cannot update future occurrences of non-recurring booking")
	}

	err = booking.CanModify()
	if err != nil {
		return err
	}

	participants, err := s.bookingRepo.GetBookingParticipants(ctx, booking.Id)
	if err != nil {
		return err
	}

	merchantTz := actor.Timezone

	isGroupBooking := booking.IsGroupBooking()

	var participantCount int
	var seriesParticipantCount int
	var participantChanges participantChanges
	var seriesParticipantChanges seriesParticipantChanges
	var seriesParticipants []domain.BookingSeriesParticipant

	isWalkIn := len(input.Customers) == 0

	if !isWalkIn || (isWalkIn && len(participants) != 0) {
		incomingCustomerIds, err := s.getParticipants(ctx, actor.MerchantId, input.Customers)
		if err != nil {
			return err
		}

		participantChanges, err = detectParticipantChanges(participants, incomingCustomerIds)
		if err != nil {
			return err
		}

		participantCount = len(participantChanges.ToInsert) + len(participantChanges.ToKeep)

		if input.UpdateAllFuture && booking.IsRecurring {
			seriesParticipants, err = s.bookingRepo.GetBookingSeriesParticipants(ctx, *booking.BookingSeriesId)
			if err != nil {
				return err
			}

			seriesParticipantChanges, err = detectSeriesParticipantChanges(participants, seriesParticipants, incomingCustomerIds)
			if err != nil {
				return err
			}

			seriesParticipantCount = len(seriesParticipantChanges.ToInsert) + len(seriesParticipantChanges.ToKeep)
		}
	}

	if isWalkIn {
		if isGroupBooking {
			participantCount = 0
			seriesParticipantCount = 0
		} else {
			participantCount = 1
			seriesParticipantCount = 1
		}
	}

	participantsChanged := len(participantChanges.ToInsert) != 0 || len(participantChanges.ToDelete) != 0
	seriesParticipantsChanged := len(seriesParticipantChanges.ToInsert) != 0 || len(seriesParticipantChanges.ToDelete) != 0

	if participantsChanged {
		if participantCount > booking.MaxParticipants {
			return fmt.Errorf("participant count (%d) cannot be higher than maximum (%d)", participantCount, booking.MaxParticipants)
		}
	}

	if seriesParticipantsChanged {
		if seriesParticipantCount > booking.MaxParticipants {
			return fmt.Errorf("participant count (%d) cannot be higher than maximum (%d)", seriesParticipantCount, booking.MaxParticipants)
		}
	}

	// TODO: priceChanged should only indicate if pricePerPerson changed. Change this once changing price is introduced
	priceChanged := participantsChanged

	var pricePerPerson currencyx.Price
	var totalPrice, seriesTotalPrice currency.Amount

	if priceChanged {
		pricePerPerson = booking.PricePerPerson

		if isWalkIn && isGroupBooking {
			totalPrice, err = currency.NewAmount("0", pricePerPerson.CurrencyCode())
			if err != nil {
				return fmt.Errorf("failed to calculate total price: %s", err.Error())
			}
		} else {
			countStr := strconv.Itoa(participantCount)

			totalPrice, err = pricePerPerson.Mul(countStr)
			if err != nil {
				return fmt.Errorf("failed to calculate total price: %s", err.Error())
			}
		}

		if input.UpdateAllFuture && booking.IsRecurring {
			if isWalkIn && isGroupBooking {
				seriesTotalPrice, err = currency.NewAmount("0", pricePerPerson.CurrencyCode())
				if err != nil {
					return fmt.Errorf("failed to calculate series total price: %s", err.Error())
				}
			} else {
				seriesCountStr := strconv.Itoa(seriesParticipantCount)

				seriesTotalPrice, err = pricePerPerson.Mul(seriesCountStr)
				if err != nil {
					return fmt.Errorf("failed to calculate series total price: %s", err.Error())
				}
			}
		}
	} else {
		pricePerPerson = booking.PricePerPerson
		totalPrice = booking.TotalPrice.Amount
	}

	timeStampChanged := !booking.FromDate.Equal(input.TimeStamp.UTC())
	merchantNoteChanged := !utils.PtrEqual(booking.MerchantNote, input.MerchantNote)
	statusChanged := booking.Status != input.BookingStatus
	employeeChanged := booking.EmployeeId == nil || *booking.EmployeeId != input.EmployeeId

	fromDate := booking.FromDate
	toDate := booking.ToDate
	timestampOffset := time.Duration(0)
	seriesOriginalDateOffset := time.Duration(0)

	seriesFromDate := booking.FromDate.In(merchantTz)

	if timeStampChanged {
		timestampOffset = input.TimeStamp.UTC().Sub(booking.FromDate)

		fromDate = fromDate.Add(timestampOffset)
		toDate = toDate.Add(timestampOffset)

		if booking.IsRecurring && booking.SeriesOriginalDate != nil {
			// For a recurring bookings we cannot use an offset as individual bookings which are part of the series
			// could have been modified. Also it has to be in the merchant's timezone to avoid DST problems
			seriesFromDate = input.TimeStamp.In(merchantTz)
			seriesOriginalDateOffset = input.TimeStamp.UTC().Sub(*booking.SeriesOriginalDate)
		}
	}

	merchantNote := booking.MerchantNote

	if merchantNoteChanged {
		merchantNote = input.MerchantNote
	}

	bookingStatus := booking.Status

	if statusChanged {
		err = booking.CanTransition(input.BookingStatus)
		if err != nil {
			return err
		}

		bookingStatus = input.BookingStatus
	}

	participantBookingStatus := bookingStatus
	// If it's a group booking the participant status can be managed separately,
	// we deault to confirmed as the merchant is adding them to the booking
	if isGroupBooking {
		participantBookingStatus = types.BookingStatusConfirmed
	}

	if employeeChanged {
		// check if employee belongs to merchant
		if _, err := s.teamRepo.GetEmployee(ctx, actor.MerchantId, input.EmployeeId); err != nil {
			return err
		}
	}

	updateSeries := input.UpdateAllFuture && booking.IsRecurring

	seriesParticipantIds := make(map[uuid.UUID]struct{}, len(seriesParticipants))
	for _, p := range seriesParticipants {
		if p.IsActive && p.CustomerId != nil {
			seriesParticipantIds[*p.CustomerId] = struct{}{}
		}
	}

	addedToSeries := utils.SliceToSet(seriesParticipantChanges.ToInsert)
	removedFromSeries := utils.SliceToSet(seriesParticipantChanges.ToDelete)

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		var oldSeriesRrule string

		if updateSeries {
			bookingSeries, err := s.bookingRepo.WithTx(tx).GetBookingSeries(ctx, *booking.BookingSeriesId)
			if err != nil {
				return err
			}

			oldSeriesRrule = bookingSeries.Rrule

			if !priceChanged {
				seriesTotalPrice = bookingSeries.TotalPrice.Amount
			}

			if employeeChanged {
				if err := s.bookingRepo.WithTx(tx).UpdateBookingSeriesEmployee(ctx, bookingSeries.Id, &input.EmployeeId); err != nil {
					return err
				}
			}

			if timeStampChanged {
				rrule, err := rrule.StrToRRule(bookingSeries.Rrule)
				if err != nil {
					return fmt.Errorf("failed to parse existing rrule: %w", err)
				}

				rrule.DTStart(seriesFromDate)
				// adjusting the until time is needed because a large timestamp offset might
				// make the last occurrences fall out of the rrule, causing occurrence calulcation problems
				rrule.Until(rrule.GetUntil().Add(seriesOriginalDateOffset))

				seriesVersion, err := s.bookingRepo.WithTx(tx).UpdateBookingSeriesRrule(ctx, bookingSeries.Id, rrule.String(), seriesFromDate)
				if err != nil {
					return err
				}

				err = s.bookingRepo.WithTx(tx).UpdateBookingSeriesOriginalDateAndVersion(ctx, booking.Id, fromDate, seriesVersion)
				if err != nil {
					return err
				}
			}

			if seriesParticipantsChanged || priceChanged {
				err = s.bookingRepo.WithTx(tx).UpdateBookingSeriesDetails(ctx, bookingSeries.Id, domain.BookingDetails{
					PricePerPerson:      pricePerPerson,
					TotalPrice:          currencyx.Price{Amount: seriesTotalPrice},
					MinParticipants:     booking.MinParticipants,
					MaxParticipants:     booking.MaxParticipants,
					CurrentParticipants: seriesParticipantCount,
				})
				if err != nil {
					return err
				}
			}

			if seriesParticipantsChanged {
				if len(seriesParticipantChanges.ToDelete) > 0 {
					err = s.bookingRepo.WithTx(tx).DeleteBookingSeriesParticipants(ctx, bookingSeries.Id, seriesParticipantChanges.ToDelete)
					if err != nil {
						return err
					}
				}

				if len(seriesParticipantChanges.ToInsert) > 0 {
					var seriesParticipantsInsert []domain.BookingSeriesParticipant

					for _, cid := range seriesParticipantChanges.ToInsert {
						seriesParticipantsInsert = append(seriesParticipantsInsert, domain.BookingSeriesParticipant{
							BookingSeriesId: bookingSeries.Id,
							CustomerId:      &cid,
							IsActive:        true,
						})
					}

					_, err = s.bookingRepo.WithTx(tx).NewBookingSeriesParticipants(ctx, actor.MerchantId, seriesParticipantsInsert)
					if err != nil {
						return err
					}
				}
			}

			_, err = s.enqueuer.InsertTx(ctx, tx, args.UpdateFutureBookingOccurrences{
				BookingSeriesId:          bookingSeries.Id,
				OccurrenceIndex:          *booking.OccurrenceIndex,
				SeriesOriginalDateOffset: seriesOriginalDateOffset,
				PriceChanged:             priceChanged,
				// series cancellation is handled by CancelByMerchant()
				StatusChangedToCancelled: false,
				CancellationReason:       "",
				EmployeeChanged:          employeeChanged,
				ParticipantsToInsert:     seriesParticipantChanges.ToInsert,
				ParticipantsToDelete:     seriesParticipantChanges.ToDelete,
				ParticipantsBefore:       seriesParticipants,
			}, &river.InsertOpts{})
			if err != nil {
				return fmt.Errorf("failed to insert update future occurrences job: %w", err)
			}
		}

		if timeStampChanged || statusChanged || merchantNoteChanged || employeeChanged {
			err = s.bookingRepo.WithTx(tx).UpdateBookingCoreBatch(ctx, actor.MerchantId, []int{booking.Id}, booking.ServiceId,
				&input.EmployeeId, []time.Time{fromDate}, []time.Time{toDate}, booking.BookingType, bookingStatus, merchantNote)
			if err != nil {
				return err
			}
		}

		if priceChanged || participantsChanged {
			err = s.bookingRepo.WithTx(tx).UpdateBookingDetailsBatch(ctx, actor.MerchantId, []int{booking.Id}, []domain.BookingDetails{{
				PricePerPerson:      pricePerPerson,
				TotalPrice:          currencyx.Price{Amount: totalPrice},
				MinParticipants:     booking.MinParticipants,
				MaxParticipants:     booking.MaxParticipants,
				CurrentParticipants: participantCount,
			}})
			if err != nil {
				return err
			}
		}

		if timeStampChanged {
			bookingPhases, err := s.bookingRepo.WithTx(tx).GetBookingPhases(ctx, booking.Id)
			if err != nil {
				return err
			}

			bookingPhasesToUpdate := make([]domain.BookingPhase, len(bookingPhases))
			for i, bp := range bookingPhases {
				bookingPhasesToUpdate[i] = domain.BookingPhase{
					Id:             bp.Id,
					BookingId:      bp.BookingId,
					ServicePhaseId: bp.ServicePhaseId,
					FromDate:       bp.FromDate.Add(timestampOffset),
					ToDate:         bp.ToDate.Add(timestampOffset),
					PhaseType:      bp.PhaseType,
				}
			}

			err = s.bookingRepo.WithTx(tx).UpdateBookingPhasesBatch(ctx, bookingPhasesToUpdate)
			if err != nil {
				return err
			}
		}

		var participantsToUpsert []domain.BookingParticipant

		if participantsChanged {
			if len(participantChanges.ToDelete) > 0 {
				err := s.bookingRepo.WithTx(tx).DeleteBookingParticipantsBatch(ctx, []int{booking.Id}, participantChanges.ToDelete)
				if err != nil {
					return err
				}
			}

			for _, cid := range participantChanges.ToInsert {
				participantsToUpsert = append(participantsToUpsert, domain.BookingParticipant{
					BookingId:  booking.Id,
					CustomerId: &cid,
					Status:     participantBookingStatus,
				})
			}
		}

		// overwrite the participant status to match the new booking status in case of appointments
		// where the statuses match eachother
		if !isGroupBooking && statusChanged {
			for _, cid := range participantChanges.ToKeep {
				participantsToUpsert = append(participantsToUpsert, domain.BookingParticipant{
					BookingId:  booking.Id,
					CustomerId: &cid,
					Status:     participantBookingStatus,
				})
			}
		}

		if participantsChanged || (!isGroupBooking && statusChanged) {
			if len(participantsToUpsert) > 0 {
				err := s.bookingRepo.WithTx(tx).UpdateBookingParticipants(ctx, actor.MerchantId, participantsToUpsert, true)
				if err != nil {
					return err
				}
			}
		}

		if timeStampChanged {
			// TODO: don't forget to change this when we will consider employee changes in this
			if booking.EmployeeId != nil {
				_, err = s.enqueuer.InsertTx(ctx, tx, args.SyncUpdateBooking{
					BookingId: booking.Id,
				}, nil)
				if err != nil {
					return err
				}
			}
		}

		if participantsChanged {
			for _, id := range participantChanges.ToDelete {
				_, inSeries := removedFromSeries[id]

				_, err = s.enqueuer.InsertTx(ctx, tx, args.BookingCancellationEmail{
					BookingId:          booking.Id,
					CustomerId:         id,
					CancellationReason: "",
					Series:             updateSeries && inSeries,
				}, nil)
				if err != nil {
					return fmt.Errorf("could not schedule booking cancellation email job: %w", err)
				}
			}

			var addedToBooking, addedToBookingSeries []uuid.UUID
			for _, id := range participantChanges.ToInsert {
				if _, inSeries := addedToSeries[id]; updateSeries && inSeries {
					addedToBookingSeries = append(addedToBookingSeries, id)
				} else {
					addedToBooking = append(addedToBooking, id)
				}
			}

			for _, added := range []struct {
				customers []uuid.UUID
				series    bool
			}{{addedToBooking, false}, {addedToBookingSeries, true}} {
				if len(added.customers) == 0 {
					continue
				}

				statuses := utils.RepeatSlice([]types.BookingStatus{participantBookingStatus}, len(added.customers))

				err := s.scheduleNewBookingEmails(ctx, tx, added.customers, statuses, booking.Id, fromDate, args.ConfirmedViaMerchant, added.series)
				if err != nil {
					return err
				}
			}
		}

		fromDateMerchantTz := fromDate.In(merchantTz)
		reminderDate := fromDateMerchantTz.Add(-24 * time.Hour)

		statusChangedToConfirmed := !isGroupBooking &&
			booking.Status == types.BookingStatusBooked &&
			input.BookingStatus == types.BookingStatusConfirmed

		for _, id := range participantChanges.ToKeep {
			if statusChangedToConfirmed {
				_, err = s.enqueuer.InsertTx(ctx, tx, args.BookingConfirmationEmail{
					BookingId:  booking.Id,
					CustomerId: id,
					Via:        args.ConfirmedViaApproval,
				}, nil)
				if err != nil {
					return fmt.Errorf("could not schedule booking confirmation email job: %w", err)
				}
			}

			if timeStampChanged {
				if reminderDate.After(time.Now().UTC()) {
					_, err = s.enqueuer.InsertTx(ctx, tx, args.BookingReminderEmail{
						BookingId:        booking.Id,
						CustomerId:       id,
						ExpectedFromDate: fromDate,
					}, &river.InsertOpts{
						ScheduledAt: reminderDate,
					})
					if err != nil {
						return fmt.Errorf("could not schedule booking reminder email job: %w", err)
					}
				}
			}

			if timeStampChanged || employeeChanged {
				if _, inSeries := seriesParticipantIds[id]; updateSeries && inSeries {
					err = s.scheduleSeriesModificationEmail(ctx, tx, args.BookingSeriesModificationEmail{
						BookingSeriesId: *booking.BookingSeriesId,
						CustomerId:      id,
						BookingId:       booking.Id,
						OccurrenceIndex: *booking.OccurrenceIndex,
						OldRrule:        oldSeriesRrule,
						OldFromDate:     booking.FromDate,
						OldToDate:       booking.ToDate,
						OldEmployeeId:   booking.EmployeeId,
					})
				} else {
					_, err = s.enqueuer.InsertTx(ctx, tx, args.BookingModificationEmail{
						BookingId:     booking.Id,
						CustomerId:    id,
						OldFromDate:   booking.FromDate,
						OldToDate:     booking.ToDate,
						OldEmployeeId: booking.EmployeeId,
					}, nil)
				}
				if err != nil {
					return fmt.Errorf("could not schedule booking modification email job: %w", err)
				}
			}
		}

		return nil
	})
}

// scheduleSeriesModificationEmail merges the edit into the email already waiting for the
// customer, if there is one. That email has to start from whichever edit starts earlier,
// but keep the rule the customer saw before the first edit.
func (s *Service) scheduleSeriesModificationEmail(ctx context.Context, tx pgx.Tx, email args.BookingSeriesModificationEmail) error {
	res, err := s.enqueuer.InsertTx(ctx, tx, email, nil)
	if err != nil || !res.UniqueSkippedAsDuplicate {
		return err
	}

	var waiting args.BookingSeriesModificationEmail
	if err := json.Unmarshal(res.Job.EncodedArgs, &waiting); err != nil {
		return fmt.Errorf("failed to decode waiting series modification email: %w", err)
	}

	if waiting.OccurrenceIndex <= email.OccurrenceIndex {
		return nil
	}

	if _, err := s.enqueuer.JobCancelTx(ctx, tx, res.Job.ID); err != nil {
		return err
	}

	// the earlier occurrence was untouched by the waiting edit, so its own snapshot still holds
	email.OldRrule = waiting.OldRrule

	_, err = s.enqueuer.InsertTx(ctx, tx, email, nil)
	return err
}

type CancelByMerchantInput struct {
	CancellationReason string
	CancelFuture       bool
}

// TODO: what should the booking participant statuses be here?
func (s *Service) CancelByMerchant(ctx context.Context, bookingId int, input CancelByMerchantInput) error {
	actor := actor.MustGetFromContext(ctx)

	booking, err := s.getBookingForActor(ctx, actor, bookingId)
	if err != nil {
		return err
	}

	if input.CancelFuture && !booking.IsRecurring {
		return fmt.Errorf("cannot cancel future occurrences of non-recurring booking")
	}

	err = booking.CanCancel()
	if err != nil {
		return err
	}

	bookingParticipants, err := s.bookingRepo.GetBookingParticipants(ctx, booking.Id)
	if err != nil {
		return err
	}

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		err = s.bookingRepo.WithTx(tx).CancelBookingByMerchant(ctx, actor.MerchantId, booking.Id, input.CancellationReason)
		if err != nil {
			return err
		}

		seriesParticipantIds := map[uuid.UUID]struct{}{}

		if input.CancelFuture {
			seriesParticipants, err := s.bookingRepo.WithTx(tx).GetBookingSeriesParticipants(ctx, *booking.BookingSeriesId)
			if err != nil {
				return err
			}

			for _, p := range seriesParticipants {
				if p.IsActive && p.CustomerId != nil {
					seriesParticipantIds[*p.CustomerId] = struct{}{}
				}
			}

			// stops occurrences after the already generated ones from being created
			err = s.bookingRepo.WithTx(tx).DeactivateBookingSeries(ctx, *booking.BookingSeriesId)
			if err != nil {
				return err
			}

			_, err = s.enqueuer.InsertTx(ctx, tx, args.UpdateFutureBookingOccurrences{
				BookingSeriesId:          *booking.BookingSeriesId,
				OccurrenceIndex:          *booking.OccurrenceIndex,
				SeriesOriginalDateOffset: time.Duration(0),
				PriceChanged:             false,
				StatusChangedToCancelled: true,
				CancellationReason:       input.CancellationReason,
				ParticipantsToInsert:     nil,
				ParticipantsToDelete:     nil,
				ParticipantsBefore:       seriesParticipants,
			}, &river.InsertOpts{})
			if err != nil {
				return fmt.Errorf("failed to insert update future occurrences job: %w", err)
			}
		}

		// series participants who are not on this occurrence still lose the rest of the series
		recipients := map[uuid.UUID]bool{}
		for _, participant := range bookingParticipants {
			if participant.CustomerId != nil {
				recipients[*participant.CustomerId] = false
			}
		}
		for id := range seriesParticipantIds {
			recipients[id] = true
		}

		for customerId, inSeries := range recipients {
			_, err = s.enqueuer.InsertTx(ctx, tx, args.BookingCancellationEmail{
				BookingId:          booking.Id,
				CancellationReason: input.CancellationReason,
				CustomerId:         customerId,
				Series:             inSeries,
			}, nil)
			if err != nil {
				return fmt.Errorf("could not schedule booking cancellation email job: %w", err)
			}
		}

		if booking.EmployeeId != nil {
			_, err = s.enqueuer.InsertTx(ctx, tx, args.SyncDeleteBooking{
				BookingId: booking.Id,
			}, nil)
			if err != nil {
				return err
			}
		}

		return nil
	})
}

type UpdatePaticipantStatusInput struct {
	Status types.BookingStatus
}

func (s *Service) UpdateParticipantStatus(ctx context.Context, bookingId int, participantId int, input UpdatePaticipantStatusInput) error {
	actor := actor.MustGetFromContext(ctx)

	booking, err := s.getBookingForActor(ctx, actor, bookingId)
	if err != nil {
		return err
	}

	if !booking.IsGroupBooking() {
		return fmt.Errorf("participant status can only be updated separately for group bookings")
	}

	err = booking.CanModify()
	if err != nil {
		return err
	}

	bookingParticipant, err := s.bookingRepo.GetBookingParticipant(ctx, participantId)
	if err != nil {
		return err
	}

	if bookingParticipant.BookingId != bookingId {
		return fmt.Errorf("participant could not be found for this booking")
	}

	err = bookingParticipant.CanTransition(input.Status)
	if err != nil {
		return err
	}

	if !booking.IsPast() && (input.Status == types.BookingStatusCompleted || input.Status == types.BookingStatusNoShow) {
		return fmt.Errorf("future booking participants cannot be completed or no-show")
	}

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		if err := s.bookingRepo.WithTx(tx).UpdateParticipantStatus(ctx, bookingId, participantId, input.Status); err != nil {
			return err
		}

		if input.Status == types.BookingStatusCancelled || input.Status == types.BookingStatusNoShow {
			newTotalPrice, err := booking.TotalPrice.Sub(booking.PricePerPerson.Amount)
			if err != nil {
				return fmt.Errorf("failed to calculate total price: %w", err)
			}

			if err = s.bookingRepo.WithTx(tx).UpdateBookingTotalPriceBatch(ctx, []int{booking.Id}, []currencyx.Price{{Amount: newTotalPrice}}); err != nil {
				return err
			}

			if input.Status == types.BookingStatusCancelled {
				updated, err := s.bookingRepo.WithTx(tx).UpdateParticipantCountBatch(ctx, []int{booking.Id}, []int{-1})
				if err != nil {
					return err
				}

				if len(updated) != 1 {
					return fmt.Errorf("participant count could not be updated")
				}
			}
		}

		return nil
	})
}

func (s *Service) GetDashboardBookings(ctx context.Context, view string) ([]domain.PublicBookingDetails, error) {
	actor := actor.MustGetFromContext(ctx)
	afterDate := time.Now().UTC()
	employeeFilter := permission.For(actor).ViewFilter(permission.Bookings)

	var bookings []domain.PublicBookingDetails
	var err error

	switch view {
	case "latest":
		bookings, err = s.bookingRepo.GetLatestBookings(ctx, actor.MerchantId, employeeFilter, afterDate, 3)
	case "upcoming":
		bookings, err = s.bookingRepo.GetUpcomingBookings(ctx, actor.MerchantId, employeeFilter, afterDate, 1)
	default:
		return []domain.PublicBookingDetails{}, validate.NewError("invalid booking view")
	}
	if err != nil {
		return []domain.PublicBookingDetails{}, err
	}

	return bookings, nil
}

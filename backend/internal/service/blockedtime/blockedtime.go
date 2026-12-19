package blockedtime

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/args"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	"github.com/miketsu-inc/reservations/backend/internal/service/team"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/internal/utils"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
	"github.com/miketsu-inc/reservations/backend/pkg/queue"
)

type Service struct {
	blockedTimeRepo domain.BlockedTimeRepository
	teamRepo        domain.TeamRepository
	merchantRepo    domain.MerchantRepository
	locationRepo    domain.LocationRepository
	teamService     *team.Service
	enqueuer        queue.Enqueuer
	txManager       db.TransactionManager
}

func NewService(blockedTime domain.BlockedTimeRepository, teamRepo domain.TeamRepository, merchantRepo domain.MerchantRepository,
	locationRepo domain.LocationRepository, teamService *team.Service, enqueuer queue.Enqueuer, txManager db.TransactionManager) *Service {
	return &Service{
		blockedTimeRepo: blockedTime,
		teamRepo:        teamRepo,
		merchantRepo:    merchantRepo,
		locationRepo:    locationRepo,
		teamService:     teamService,
		enqueuer:        enqueuer,
		txManager:       txManager,
	}
}

func (s *Service) SetEnqueuer(client queue.Enqueuer) {
	s.enqueuer = client
}

type NewInput struct {
	Name              string
	EmployeeIds       []int
	BlockedTimeTypeId *int
	FromDate          *time.Time
	ToDate            *time.Time
	BlockedDay        *time.Time
	IsAllDay          bool
}

func validateBlockedTime(isAllDay bool, blockedDay, fromDate, toDate *time.Time) error {
	if isAllDay {
		if blockedDay == nil || fromDate != nil || toDate != nil {
			return ErrAllDayBlockedTimeDateRequired
		}

		return nil
	}

	if blockedDay != nil || fromDate == nil || toDate == nil {
		return ErrTimedBlockedTimeDatesRequired
	}

	if !toDate.After(*fromDate) {
		return ErrInvalidBlockedTimeDateRange
	}

	if toDate.Sub(*fromDate) > 24*time.Hour {
		return ErrBlockedTimeDurationTooLong
	}

	return nil
}

func (s *Service) validateBlockedTimeType(ctx context.Context, merchantId uuid.UUID, typeId *int) error {
	if typeId == nil {
		return nil
	}

	exists, err := s.blockedTimeRepo.IsMerchantBlockedTimeType(ctx, merchantId, *typeId)
	if err != nil {
		return err
	}

	if !exists {
		return ErrBlockedTimeTypeNotFound
	}

	return nil
}

func optionalTimesEqual(a, b *time.Time) bool {
	if a == nil || b == nil {
		return a == b
	}

	return a.Equal(*b)
}

func (s *Service) getBlockedTimeForActor(ctx context.Context, actor actor.EmployeeContext, blockedTimeId int) (domain.BlockedTimeEmployees, error) {
	blockedTime, err := s.blockedTimeRepo.GetBlockedTimeEmployees(ctx, blockedTimeId)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.BlockedTimeEmployees{}, ErrBlockedTimeNotFound
		}

		return domain.BlockedTimeEmployees{}, err
	}

	if blockedTime.MerchantId != actor.MerchantId {
		return domain.BlockedTimeEmployees{}, ErrBlockedTimeNotFound
	}

	can := permission.For(actor)

	if can.EditAll(permission.BlockedTimes) {
		return blockedTime, nil
	}

	if !can.View(permission.BlockedTimes, blockedTime.EmployeeIds...) {
		return domain.BlockedTimeEmployees{}, ErrBlockedTimeNotFound
	}

	activeEmployees, err := s.teamRepo.GetActiveEmployees(ctx, actor.MerchantId)
	if err != nil {
		return domain.BlockedTimeEmployees{}, err
	}

	// Deactivated employees count as unassigned, the same as on the calendar,
	// so they don't make a blocked time shared
	activeIds := make([]int, 0, len(blockedTime.EmployeeIds))
	for _, employee := range activeEmployees {
		if slices.Contains(blockedTime.EmployeeIds, employee.Id) {
			activeIds = append(activeIds, employee.Id)
		}
	}

	if !can.Edit(permission.BlockedTimes, activeIds...) {
		return domain.BlockedTimeEmployees{}, domain.ErrEmployeeAccessDenied
	}

	return blockedTime, nil
}

func (s *Service) New(ctx context.Context, input NewInput) error {
	actor := actor.MustGetFromContext(ctx)

	if err := validateBlockedTime(input.IsAllDay, input.BlockedDay, input.FromDate, input.ToDate); err != nil {
		return err
	}

	if !permission.For(actor).Edit(permission.BlockedTimes, input.EmployeeIds...) {
		return domain.ErrEmployeeAccessDenied
	}

	if err := s.teamService.IsInActiveEmployees(ctx, actor.MerchantId, input.EmployeeIds); err != nil {
		return err
	}

	if err := s.validateBlockedTimeType(ctx, actor.MerchantId, input.BlockedTimeTypeId); err != nil {
		return err
	}

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		ids, err := s.blockedTimeRepo.WithTx(tx).BulkInsertBlockedTime(ctx, []domain.BlockedTime{{
			MerchantId:        actor.MerchantId,
			BlockedTimeTypeId: input.BlockedTimeTypeId,
			Name:              input.Name,
			FromDate:          input.FromDate,
			ToDate:            input.ToDate,
			BlockedDay:        input.BlockedDay,
			IsAllDay:          input.IsAllDay,
			Source:            &types.EventSourceInternal,
		}})
		if err != nil {
			return err
		}

		err = s.blockedTimeRepo.WithTx(tx).BulkInsertEmployeeBlockedTime(ctx, actor.MerchantId, utils.RepeatEach(ids, len(input.EmployeeIds)), input.EmployeeIds)
		if err != nil {
			return err
		}

		_, err = s.enqueuer.InsertTx(ctx, tx, args.SyncNewBlockedTimeDispatcher{
			BlockedTimeId: ids[0],
		}, nil)
		if err != nil {
			return err
		}

		return nil
	})
}

type UpdateInput struct {
	BlockedTimeId     int
	Name              string
	BlockedTimeTypeId *int
	FromDate          *time.Time
	ToDate            *time.Time
	BlockedDay        *time.Time
	IsAllDay          bool
	EmployeeIds       []int
}

func (s *Service) Update(ctx context.Context, input UpdateInput) error {
	actor := actor.MustGetFromContext(ctx)

	blockedTime, err := s.getBlockedTimeForActor(ctx, actor, input.BlockedTimeId)
	if err != nil {
		return err
	}

	if !permission.For(actor).Edit(permission.BlockedTimes, input.EmployeeIds...) {
		return domain.ErrEmployeeAccessDenied
	}

	if err := validateBlockedTime(input.IsAllDay, input.BlockedDay, input.FromDate, input.ToDate); err != nil {
		return err
	}

	if err := s.teamService.IsInActiveEmployees(ctx, actor.MerchantId, input.EmployeeIds); err != nil {
		return err
	}

	if err := s.validateBlockedTimeType(ctx, actor.MerchantId, input.BlockedTimeTypeId); err != nil {
		return err
	}

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		err := s.blockedTimeRepo.WithTx(tx).UpdateBlockedTime(ctx, domain.BlockedTime{
			Id:                input.BlockedTimeId,
			MerchantId:        actor.MerchantId,
			BlockedTimeTypeId: input.BlockedTimeTypeId,
			Name:              input.Name,
			FromDate:          input.FromDate,
			ToDate:            input.ToDate,
			BlockedDay:        input.BlockedDay,
			IsAllDay:          input.IsAllDay,
		})
		if err != nil {
			return err
		}

		employeeChanges, err := s.teamService.DetectEmployeeChanges(blockedTime.EmployeeIds, input.EmployeeIds)
		if err != nil {
			return err
		}

		if len(employeeChanges.ToDelete) > 0 {
			err := s.blockedTimeRepo.WithTx(tx).BulkDeleteEmployeeBlockedTime(ctx, []int{blockedTime.Id}, employeeChanges.ToDelete)
			if err != nil {
				return err
			}
		}

		if len(employeeChanges.ToInsert) > 0 {
			btIds := utils.RepeatSlice([]int{input.BlockedTimeId}, len(employeeChanges.ToInsert))

			err = s.blockedTimeRepo.WithTx(tx).BulkInsertEmployeeBlockedTime(ctx, actor.MerchantId, btIds, employeeChanges.ToInsert)
			if err != nil {
				return err
			}
		}

		if blockedTime.Name != input.Name ||
			len(employeeChanges.ToDelete) > 0 ||
			len(employeeChanges.ToInsert) > 0 ||
			blockedTime.IsAllDay != input.IsAllDay ||
			!optionalTimesEqual(blockedTime.BlockedDay, input.BlockedDay) ||
			!optionalTimesEqual(blockedTime.FromDate, input.FromDate) ||
			!optionalTimesEqual(blockedTime.ToDate, input.ToDate) {
			_, err = s.enqueuer.InsertTx(ctx, tx, args.SyncUpdateBlockedTimeDispatcher{
				BlockedTimeId: input.BlockedTimeId,
			}, nil)
			if err != nil {
				return err
			}
		}

		return nil
	})
}

func (s *Service) Delete(ctx context.Context, blockedTimeId int) error {
	actor := actor.MustGetFromContext(ctx)

	blockedTime, err := s.getBlockedTimeForActor(ctx, actor, blockedTimeId)
	if err != nil {
		return err
	}

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		err := s.blockedTimeRepo.WithTx(tx).BulkDeleteBlockedTime(ctx, []int{blockedTime.Id})
		if err != nil {
			return err
		}

		_, err = s.enqueuer.InsertTx(ctx, tx, args.SyncDeleteBlockedTimeDispatcher{
			BlockedTimeId: blockedTime.Id,
		}, nil)
		if err != nil {
			return err
		}

		return nil
	})
}

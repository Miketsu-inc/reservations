package catalog

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/repository"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
)

type NewCategoryInput struct {
	Name string
}

func (s *Service) NewCategory(ctx context.Context, input NewCategoryInput) error {
	actor := actor.MustGetFromContext(ctx)

	err := s.catalogRepo.NewServiceCategory(ctx, actor.MerchantId, domain.ServiceCategory{
		Name:     input.Name,
		Sequence: 0,
	})
	if err != nil {
		if db.IsUniqueConstraintViolation(err, repository.UniqueServiceCategoryNameConstraint) {
			return ErrServiceCategoryNameNotUnique
		}

		return err
	}

	return nil
}

type UpdateCategoryInput struct {
	Name string
}

func (s *Service) UpdateCategory(ctx context.Context, categoryId int, input UpdateCategoryInput) error {
	actor := actor.MustGetFromContext(ctx)

	err := s.catalogRepo.UpdateServiceCategory(ctx, actor.MerchantId, domain.ServiceCategory{
		Id:   categoryId,
		Name: input.Name,
	})
	if err != nil {
		if db.IsUniqueConstraintViolation(err, repository.UniqueServiceCategoryNameConstraint) {
			return ErrServiceCategoryNameNotUnique
		}

		return err
	}

	return nil
}

func (s *Service) DeleteCategory(ctx context.Context, categoryId int) error {
	actor := actor.MustGetFromContext(ctx)

	return s.txManager.WithTransaction(ctx, func(tx pgx.Tx) error {
		err := s.catalogRepo.WithTx(tx).UncategorizeServicesInCategory(ctx, actor.MerchantId, categoryId)
		if err != nil {
			return err
		}

		err = s.catalogRepo.WithTx(tx).DeleteServiceCategory(ctx, actor.MerchantId, categoryId)
		if err != nil {
			return err
		}

		return s.catalogRepo.WithTx(tx).ReorderServiceCategoriesAfterDelete(ctx, actor.MerchantId)
	})
}

type ReorderCategoriesInput struct {
	Categories []int
}

func (s *Service) ReorderCategories(ctx context.Context, input ReorderCategoriesInput) error {
	actor := actor.MustGetFromContext(ctx)

	idSet := make(map[int]struct{}, len(input.Categories))
	for _, id := range input.Categories {
		if _, ok := idSet[id]; ok {
			return ErrDuplicateServiceCategoryId
		}

		idSet[id] = struct{}{}
	}

	err := s.catalogRepo.ReorderServiceCategories(ctx, actor.MerchantId, input.Categories)
	if err != nil {
		return err
	}

	return nil
}

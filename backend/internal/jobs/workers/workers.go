package workers

import (
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/args"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/schedule"
	"github.com/miketsu-inc/reservations/backend/internal/service/auth"
	"github.com/miketsu-inc/reservations/backend/internal/service/booking"
	"github.com/miketsu-inc/reservations/backend/internal/service/email"
	"github.com/miketsu-inc/reservations/backend/internal/service/externalcalendar"
	"github.com/miketsu-inc/reservations/backend/internal/service/media"
	"github.com/miketsu-inc/reservations/backend/pkg/db"
	"github.com/riverqueue/river"
)

type Deps struct {
	AuthService        *auth.Service
	BookingService     *booking.Service
	EmailService       *email.Service
	ExtCalendarService *externalcalendar.Service
	MediaService       *media.Service
	BookingRepo        domain.BookingRepository
	CatalogRepo        domain.CatalogRepository
	UserRepo           domain.UserRepository
	ExtCalendarRepo    domain.ExternalCalendarRepository
	TeamRepo           domain.TeamRepository
	MerchantRepo       domain.MerchantRepository
	TxManager          db.TransactionManager
}

func RegisterWorkers(workers *river.Workers, deps Deps) {
	river.AddWorker(workers, NewBookingPendingEmailWorker(deps.EmailService, deps.BookingRepo))
	river.AddWorker(workers, NewBookingConfirmationEmailWorker(deps.EmailService, deps.BookingRepo))
	river.AddWorker(workers, NewBookingReminderEmailWorker(deps.EmailService, deps.BookingRepo))
	river.AddWorker(workers, NewBookingCancellationEmail(deps.EmailService, deps.BookingRepo))
	river.AddWorker(workers, NewBookingModificationEmail(deps.EmailService, deps.BookingRepo, deps.TeamRepo))
	river.AddWorker(workers, NewBookingSeriesModificationEmail(deps.EmailService, deps.BookingRepo, deps.TeamRepo))
	river.AddWorker(workers, NewForgotPasswordEmail(deps.EmailService, deps.UserRepo))
	river.AddWorker(workers, NewVerificationCodeEmail(deps.EmailService, deps.AuthService))
	river.AddWorker(workers, NewEmployeeInvitationEmail(deps.EmailService, deps.TeamRepo, deps.MerchantRepo))

	river.AddWorker(workers, NewIncrementalCalendarSync(deps.ExtCalendarService, deps.ExtCalendarRepo))
	river.AddWorker(workers, NewSyncNewBooking(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncUpdateBooking(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncDeleteBooking(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncNewBlockedTimeDispatcher(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncNewBlockedTime(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncUpdateBlockedTimeDispatcher(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncUpdateBlockedTime(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncDeleteBlockedTimeDispatcher(deps.ExtCalendarService))
	river.AddWorker(workers, NewSyncDeleteBlockedTime(deps.ExtCalendarService))
	river.AddWorker(workers, NewHandleChannelExpiration(deps.ExtCalendarService))

	river.AddWorker(workers, NewRecurringBookingScheduler(deps.BookingRepo))
	river.AddWorker(workers, NewBookingOccurrenceGenerator(deps.BookingService, deps.BookingRepo))
	river.AddWorker(workers, NewUpdateFutureBookingOccurrences(deps.BookingService, deps.BookingRepo, deps.CatalogRepo))

	river.AddWorker(workers, NewHandleInvitationExpiration(deps.TeamRepo))

	river.AddWorker(workers, NewProcessImage(deps.MediaService))
	river.AddWorker(workers, NewDeleteImage(deps.MediaService))
	river.AddWorker(workers, NewCleanupImages(deps.MediaService))
}

func GetPeriodicJobs() []*river.PeriodicJob {
	return []*river.PeriodicJob{
		river.NewPeriodicJob(schedule.NewDailyMidnight(time.UTC),
			func() (river.JobArgs, *river.InsertOpts) {
				return args.HandleChannelExpiration{}, nil
			}, &river.PeriodicJobOpts{RunOnStart: true},
		),
		river.NewPeriodicJob(schedule.NewDailyMidnight(time.UTC),
			func() (river.JobArgs, *river.InsertOpts) {
				return args.RecurringBookingScheduler{}, nil
			}, &river.PeriodicJobOpts{RunOnStart: true},
		),
		river.NewPeriodicJob(schedule.NewDailyMidnight(time.UTC),
			func() (river.JobArgs, *river.InsertOpts) {
				return args.HandleInvitationExpiration{}, nil
			}, &river.PeriodicJobOpts{RunOnStart: true}),
		river.NewPeriodicJob(river.PeriodicInterval(time.Hour),
			func() (river.JobArgs, *river.InsertOpts) {
				return args.CleanupImages{}, nil
			}, &river.PeriodicJobOpts{RunOnStart: true}),
	}
}

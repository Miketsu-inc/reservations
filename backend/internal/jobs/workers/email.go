package workers

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/url"
	"slices"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/miketsu-inc/reservations/backend/cmd/config"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/jobs/args"
	"github.com/miketsu-inc/reservations/backend/internal/service/auth"
	"github.com/miketsu-inc/reservations/backend/internal/service/email"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/lang"
	"github.com/riverqueue/river"
	"github.com/teambition/rrule-go"
	"golang.org/x/text/language"
)

type bookingLocale struct {
	lang language.Tag
	tz   *time.Location
}

func newBookingLocale(booking domain.BookingForEmail) (bookingLocale, error) {
	tz, err := time.LoadLocation(booking.Timezone)
	if err != nil {
		return bookingLocale{}, err
	}

	l := bookingLocale{lang: lang.GetDefaultLang(), tz: tz}

	if booking.UserLanguage != nil {
		l.lang, err = language.Parse(*booking.UserLanguage)
		if err != nil {
			return bookingLocale{}, err
		}
	}

	return l, nil
}

func (l bookingLocale) timeRange(from, to time.Time) string {
	return fmt.Sprintf("%s - %s", from.In(l.tz).Format("15:04"), to.In(l.tz).Format("15:04"))
}

func (l bookingLocale) date(t time.Time) string {
	return email.FormatDate(l.lang, t.In(l.tz))
}

func manageBookingLink(bookingId int) string {
	return fmt.Sprintf("%s/bookings/%d", config.LoadEnvVars().TANGO_URL, bookingId)
}

func directionsLink(geoPoint *types.GeoPoint, address string) string {
	destination := address
	if geoPoint != nil {
		destination = fmt.Sprintf("%f,%f", geoPoint.Lat, geoPoint.Lon)
	}

	return "https://www.google.com/maps/dir/?api=1&destination=" + url.QueryEscape(destination)
}

func isUpcomingForCustomer(booking domain.BookingForEmail) bool {
	if booking.CustomerEmail == nil || booking.ParticipantStatus == nil {
		return false
	}

	if booking.Status == types.BookingStatusCancelled || *booking.ParticipantStatus == types.BookingStatusCancelled {
		return false
	}

	if booking.Status == types.BookingStatusCompleted || *booking.ParticipantStatus == types.BookingStatusCompleted {
		return false
	}

	return !time.Now().UTC().After(booking.FromDate)
}

type BookingPendingEmail struct {
	river.WorkerDefaults[args.BookingPendingEmail]

	emailService *email.Service
	bookingRepo  domain.BookingRepository
}

func NewBookingPendingEmailWorker(emailService *email.Service, bookingRepo domain.BookingRepository) *BookingPendingEmail {
	return &BookingPendingEmail{emailService: emailService, bookingRepo: bookingRepo}
}

func (w *BookingPendingEmail) Work(ctx context.Context, job *river.Job[args.BookingPendingEmail]) error {
	booking, err := w.bookingRepo.GetBookingForEmail(ctx, job.Args.BookingId, job.Args.CustomerId)
	if err != nil {
		return err
	}

	if !isUpcomingForCustomer(booking) || booking.Status != types.BookingStatusBooked {
		return nil
	}

	locale, err := newBookingLocale(booking)
	if err != nil {
		return err
	}

	price, err := currencyx.Format(booking.PricePerPerson.Amount)
	if err != nil {
		return err
	}

	return w.emailService.BookingPending(ctx, locale.lang, *booking.CustomerEmail, email.BookingPendingData{
		Time:            locale.timeRange(booking.FromDate, booking.ToDate),
		Date:            locale.date(booking.FromDate),
		Location:        booking.FormattedLocation,
		ServiceName:     booking.ServiceName,
		TimeZone:        locale.tz.String(),
		ModifyLink:      manageBookingLink(booking.Id),
		MerchantName:    booking.MerchantName,
		Price:           price,
		PriceType:       booking.PriceType.String(),
		AddedByMerchant: job.Args.AddedByMerchant,
	})
}

type BookingConfirmationEmail struct {
	river.WorkerDefaults[args.BookingConfirmationEmail]

	emailService *email.Service
	bookingRepo  domain.BookingRepository
}

func NewBookingConfirmationEmailWorker(emailService *email.Service, bookingRepo domain.BookingRepository) *BookingConfirmationEmail {
	return &BookingConfirmationEmail{emailService: emailService, bookingRepo: bookingRepo}
}

func (w *BookingConfirmationEmail) Work(ctx context.Context, job *river.Job[args.BookingConfirmationEmail]) error {
	booking, err := w.bookingRepo.GetBookingForEmail(ctx, job.Args.BookingId, job.Args.CustomerId)
	if err != nil {
		return err
	}

	if !isUpcomingForCustomer(booking) || booking.Status != types.BookingStatusConfirmed {
		return nil
	}

	locale, err := newBookingLocale(booking)
	if err != nil {
		return err
	}

	price, err := currencyx.Format(booking.PricePerPerson.Amount)
	if err != nil {
		return err
	}

	return w.emailService.BookingConfirmation(ctx, locale.lang, *booking.CustomerEmail, email.BookingConfirmationData{
		Time:         locale.timeRange(booking.FromDate, booking.ToDate),
		Date:         locale.date(booking.FromDate),
		Location:     booking.FormattedLocation,
		ServiceName:  booking.ServiceName,
		TimeZone:     locale.tz.String(),
		ModifyLink:   manageBookingLink(booking.Id),
		MerchantName: booking.MerchantName,
		Price:        price,
		PriceType:    booking.PriceType.String(),
		EmployeeName: email.FormatShortName(booking.EmployeeFirstName, booking.EmployeeLastName),
		Via:          string(job.Args.Via),
	})
}

type BookingReminderEmail struct {
	river.WorkerDefaults[args.BookingReminderEmail]

	emailService *email.Service
	bookingRepo  domain.BookingRepository
}

func NewBookingReminderEmailWorker(emailService *email.Service, bookingRepo domain.BookingRepository) *BookingReminderEmail {
	return &BookingReminderEmail{emailService: emailService, bookingRepo: bookingRepo}
}

func (w *BookingReminderEmail) Work(ctx context.Context, job *river.Job[args.BookingReminderEmail]) error {
	booking, err := w.bookingRepo.GetBookingForEmail(ctx, job.Args.BookingId, job.Args.CustomerId)
	if err != nil {
		return err
	}

	if !isUpcomingForCustomer(booking) || !job.Args.ExpectedFromDate.Equal(booking.FromDate) {
		return nil
	}

	locale, err := newBookingLocale(booking)
	if err != nil {
		return err
	}

	price, err := currencyx.Format(booking.PricePerPerson.Amount)
	if err != nil {
		return err
	}

	return w.emailService.BookingReminder(ctx, locale.lang, *booking.CustomerEmail, email.BookingReminderData{
		Time:           locale.timeRange(booking.FromDate, booking.ToDate),
		Date:           locale.date(booking.FromDate),
		Location:       booking.FormattedLocation,
		ServiceName:    booking.ServiceName,
		TimeZone:       locale.tz.String(),
		ModifyLink:     manageBookingLink(booking.Id),
		MerchantName:   booking.MerchantName,
		Price:          price,
		PriceType:      booking.PriceType.String(),
		EmployeeName:   email.FormatShortName(booking.EmployeeFirstName, booking.EmployeeLastName),
		DirectionsLink: directionsLink(booking.GeoPoint, booking.FormattedLocation),
	})
}

type BookingCancellationEmail struct {
	river.WorkerDefaults[args.BookingCancellationEmail]

	emailService *email.Service
	bookingRepo  domain.BookingRepository
}

func NewBookingCancellationEmail(emailService *email.Service, bookingRepo domain.BookingRepository) *BookingCancellationEmail {
	return &BookingCancellationEmail{emailService: emailService, bookingRepo: bookingRepo}
}

func (w *BookingCancellationEmail) Work(ctx context.Context, job *river.Job[args.BookingCancellationEmail]) error {
	booking, err := w.bookingRepo.GetBookingForEmail(ctx, job.Args.BookingId, job.Args.CustomerId)
	if err != nil {
		return err
	}

	if booking.CustomerEmail == nil {
		return nil
	}

	// TODO: how could we prevent duplicate cancellation emails?
	// if booking.Status == types.BookingStatusCancelled || booking.ParticipantStatus == types.BookingStatusCancelled {
	// 	return nil
	// }

	if booking.ParticipantStatus == nil {
		return nil
	}

	if booking.Status == types.BookingStatusCompleted || *booking.ParticipantStatus == types.BookingStatusCompleted {
		return nil
	}

	if time.Now().UTC().After(booking.FromDate) {
		return nil
	}

	locale, err := newBookingLocale(booking)
	if err != nil {
		return err
	}

	return w.emailService.BookingCancellation(ctx, locale.lang, *booking.CustomerEmail, email.BookingCancellationData{
		Time:           locale.timeRange(booking.FromDate, booking.ToDate),
		Date:           locale.date(booking.FromDate),
		Location:       booking.FormattedLocation,
		ServiceName:    booking.ServiceName,
		TimeZone:       locale.tz.String(),
		Reason:         job.Args.CancellationReason,
		NewBookingLink: fmt.Sprintf("%s/m/%s", config.LoadEnvVars().TANGO_URL, booking.MerchantUrl),
		MerchantName:   booking.MerchantName,
	})
}

type BookingModificationEmail struct {
	river.WorkerDefaults[args.BookingModificationEmail]

	emailService *email.Service
	bookingRepo  domain.BookingRepository
	teamRepo     domain.TeamRepository
}

func NewBookingModificationEmail(emailService *email.Service, bookingRepo domain.BookingRepository, teamRepo domain.TeamRepository) *BookingModificationEmail {
	return &BookingModificationEmail{emailService: emailService, bookingRepo: bookingRepo, teamRepo: teamRepo}
}

func (w *BookingModificationEmail) Work(ctx context.Context, job *river.Job[args.BookingModificationEmail]) error {
	booking, err := w.bookingRepo.GetBookingForEmail(ctx, job.Args.BookingId, job.Args.CustomerId)
	if err != nil {
		return err
	}

	if !isUpcomingForCustomer(booking) {
		return nil
	}

	modification, err := buildModification(ctx, w.teamRepo, booking, job.Args.OldFromDate, job.Args.OldToDate, job.Args.OldEmployeeId)
	if err != nil || !modification.changed {
		return err
	}

	return w.emailService.BookingModification(ctx, modification.locale.lang, *booking.CustomerEmail, modification.data)
}

type BookingSeriesModificationEmail struct {
	river.WorkerDefaults[args.BookingSeriesModificationEmail]

	emailService *email.Service
	bookingRepo  domain.BookingRepository
	teamRepo     domain.TeamRepository
}

func NewBookingSeriesModificationEmail(emailService *email.Service, bookingRepo domain.BookingRepository, teamRepo domain.TeamRepository) *BookingSeriesModificationEmail {
	return &BookingSeriesModificationEmail{emailService: emailService, bookingRepo: bookingRepo, teamRepo: teamRepo}
}

func (w *BookingSeriesModificationEmail) Work(ctx context.Context, job *river.Job[args.BookingSeriesModificationEmail]) error {
	series, err := w.bookingRepo.GetBookingSeries(ctx, job.Args.BookingSeriesId)
	if err != nil {
		return err
	}

	if !series.IsActive {
		return nil
	}

	seriesParticipants, err := w.bookingRepo.GetBookingSeriesParticipants(ctx, series.Id)
	if err != nil {
		return err
	}

	inSeries := slices.ContainsFunc(seriesParticipants, func(p domain.BookingSeriesParticipant) bool {
		return p.IsActive && p.CustomerId != nil && *p.CustomerId == job.Args.CustomerId
	})
	if !inSeries {
		return nil
	}

	booking, err := w.bookingRepo.GetBookingForEmail(ctx, job.Args.BookingId, job.Args.CustomerId)
	if err != nil {
		return err
	}

	if !isUpcomingForCustomer(booking) {
		return nil
	}

	modification, err := buildModification(ctx, w.teamRepo, booking, job.Args.OldFromDate, job.Args.OldToDate, job.Args.OldEmployeeId)
	if err != nil || !modification.changed {
		return err
	}

	rule, err := rrule.StrToRRule(series.Rrule)
	if err != nil {
		return fmt.Errorf("failed to parse series rrule: %w", err)
	}

	oldRule, err := rrule.StrToRRule(job.Args.OldRrule)
	if err != nil {
		return fmt.Errorf("failed to parse old series rrule: %w", err)
	}

	locale := modification.locale
	data := modification.data
	data.Recurrence = w.emailService.FormatRecurrence(locale.lang, rule)
	data.OldRecurrence = w.emailService.FormatRecurrence(locale.lang, oldRule)
	data.SeriesFrom = email.FormatDateLong(locale.lang, booking.FromDate.In(locale.tz))
	data.SeriesUntil = email.FormatDateLong(locale.lang, rule.GetUntil().In(locale.tz))

	return w.emailService.BookingModification(ctx, locale.lang, *booking.CustomerEmail, data)
}

type modification struct {
	data    email.BookingModificationData
	locale  bookingLocale
	changed bool
}

func buildModification(ctx context.Context, teamRepo domain.TeamRepository, booking domain.BookingForEmail,
	oldFromDate, oldToDate time.Time, oldEmployeeId *int) (modification, error) {
	timeChanged := !oldFromDate.Equal(booking.FromDate) || !oldToDate.Equal(booking.ToDate)

	// assigning or unassigning an employee is not worth an email, only a swap is
	employeeChanged := oldEmployeeId != nil && booking.EmployeeId != nil &&
		*oldEmployeeId != *booking.EmployeeId

	var oldEmployeeName string
	if employeeChanged {
		oldEmployee, err := teamRepo.GetEmployee(ctx, booking.MerchantId, *oldEmployeeId)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return modification{}, err
		}

		oldEmployeeName = email.FormatShortName(oldEmployee.FirstName, oldEmployee.LastName)
		employeeChanged = oldEmployeeName != ""
	}

	if !timeChanged && !employeeChanged {
		return modification{}, nil
	}

	locale, err := newBookingLocale(booking)
	if err != nil {
		return modification{}, err
	}

	price, err := currencyx.Format(booking.PricePerPerson.Amount)
	if err != nil {
		return modification{}, err
	}

	return modification{
		locale:  locale,
		changed: true,
		data: email.BookingModificationData{
			Time:            locale.timeRange(booking.FromDate, booking.ToDate),
			Date:            locale.date(booking.FromDate),
			Location:        booking.FormattedLocation,
			ServiceName:     booking.ServiceName,
			TimeZone:        locale.tz.String(),
			ModifyLink:      manageBookingLink(booking.Id),
			MerchantName:    booking.MerchantName,
			Price:           price,
			PriceType:       booking.PriceType.String(),
			EmployeeName:    email.FormatShortName(booking.EmployeeFirstName, booking.EmployeeLastName),
			TimeChanged:     timeChanged,
			OldTime:         locale.timeRange(oldFromDate, oldToDate),
			OldDate:         locale.date(oldFromDate),
			EmployeeChanged: employeeChanged,
			OldEmployeeName: oldEmployeeName,
		},
	}, nil
}

type ForgotPasswordEmail struct {
	river.WorkerDefaults[args.ForgotPasswordEmail]

	emailService *email.Service
	userRepo     domain.UserRepository
}

func NewForgotPasswordEmail(emailService *email.Service, userRepo domain.UserRepository) *ForgotPasswordEmail {
	return &ForgotPasswordEmail{emailService: emailService, userRepo: userRepo}
}

func (w *ForgotPasswordEmail) Work(ctx context.Context, job *river.Job[args.ForgotPasswordEmail]) error {
	user, err := w.userRepo.GetUser(ctx, job.Args.UserId)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}

		return err
	}

	if user.IsOauthUser() {
		return nil
	}

	lang, err := language.Parse(user.Language)
	if err != nil {
		return err
	}

	return w.emailService.ForgotPassword(ctx, lang, user.Email, email.ForgotPasswordData{
		PasswordLink: fmt.Sprintf("%s/reset-password?token=%s", config.LoadEnvVars().TANGO_URL, job.Args.Token),
	})
}

type VerificationCodeEmail struct {
	river.WorkerDefaults[args.VerificationCodeEmail]

	emailService *email.Service
	authService  *auth.Service
}

func NewVerificationCodeEmail(emailService *email.Service, authService *auth.Service) *VerificationCodeEmail {
	return &VerificationCodeEmail{emailService: emailService, authService: authService}
}

func (w *VerificationCodeEmail) Work(ctx context.Context, job *river.Job[args.VerificationCodeEmail]) error {
	code, err := w.authService.VerificationCodeToSend(ctx, job.Args.CodeId)
	if err != nil {
		return err
	}

	if code == "" {
		return nil
	}

	return w.emailService.EmailVerification(ctx, job.Args.Language, job.Args.Email, email.EmailVerificationData{
		Code: code,
	})
}

type EmployeeInvitationEmail struct {
	river.WorkerDefaults[args.EmployeeInvitationEmail]

	emailService *email.Service
	teamRepo     domain.TeamRepository
	merchantRepo domain.MerchantRepository
}

func NewEmployeeInvitationEmail(emailService *email.Service, teamRepo domain.TeamRepository, merchantRepo domain.MerchantRepository) *EmployeeInvitationEmail {
	return &EmployeeInvitationEmail{emailService: emailService, teamRepo: teamRepo, merchantRepo: merchantRepo}
}

func (w *EmployeeInvitationEmail) Work(ctx context.Context, job *river.Job[args.EmployeeInvitationEmail]) error {
	invitation, err := w.teamRepo.GetEmployeeInvitation(ctx, job.Args.InvitationId)
	if err != nil {
		return err
	}

	if !invitation.IsPending() || invitation.TokenHash != fmt.Sprintf("%x", sha256.Sum256([]byte(job.Args.Token))) {
		return nil
	}

	inviterName := ""

	if invitation.InvitedBy != nil {
		employee, err := w.teamRepo.GetEmployee(ctx, invitation.MerchantId, *invitation.InvitedBy)
		if err != nil {
			return err
		}

		if employee.FirstName != nil && employee.LastName != nil {
			inviterName = fmt.Sprintf("%s %s", *employee.FirstName, *employee.LastName)
		}
	}

	merchant, err := w.merchantRepo.GetMerchant(ctx, invitation.MerchantId)
	if err != nil {
		return err
	}

	return w.emailService.EmployeeInvitation(ctx, job.Args.Language, invitation.Email, email.EmployeeInvitationData{
		InviterName:  inviterName,
		MerchantName: merchant.Name,
		AcceptLink:   fmt.Sprintf("%s/invitations?token=%s", config.LoadEnvVars().TANGO_URL, job.Args.Token),
	})
}

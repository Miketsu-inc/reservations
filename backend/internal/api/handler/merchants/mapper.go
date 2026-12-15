package merchants

import (
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	mediaServ "github.com/miketsu-inc/reservations/backend/internal/service/media"
	merchantServ "github.com/miketsu-inc/reservations/backend/internal/service/merchant"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
)

func mapToMeResp(in actor.EmployeeContext) meResp {
	return meResp{
		UserId:     in.UserId,
		MerchantId: in.MerchantId,
		EmployeeId: in.EmployeeId,
		Role:       in.Role,
	}
}

func mapToUpdateNameInput(in updateNameReq) merchantServ.UpdateNameInput {
	return merchantServ.UpdateNameInput{
		Name: in.Name,
	}
}

func mapToGetDashboardBookingsResp(in []domain.PublicBookingDetails) getDashboardBookingsResp {
	bookings := make([]dashboardBookingResp, len(in))

	for i, booking := range in {
		participants := make([]customerResp, len(booking.Participants))
		for j, p := range booking.Participants {
			participants[j] = customerResp{
				Id:        p.CustomerId,
				FirstName: p.FirstName,
				LastName:  p.LastName,
				AvatarUrl: mediaServ.NewURL(p.AvatarImageId, mediaServ.VariantSmall),
			}
		}

		bookings[i] = dashboardBookingResp{
			ID:                  booking.ID,
			BookingType:         booking.BookingType,
			BookingStatus:       booking.BookingStatus,
			IsRecurring:         booking.IsRecurring,
			FromDate:            booking.FromDate,
			ToDate:              booking.ToDate,
			HasCustomerNote:     booking.HasCustomerNote,
			MerchantNote:        booking.MerchantNote,
			ServiceName:         booking.ServiceName,
			ServiceColor:        booking.ServiceColor,
			Price:               booking.Price.ToFormatted(),
			PriceType:           booking.PriceType,
			CurrentParticipants: booking.CurrentParticipants,
			MaxParticipants:     booking.MaxParticipants,
			Participants:        participants,
			Employee:            mapToEmployeeResp(booking.EmployeeId, booking.EmployeeFirstName, booking.EmployeeLastName, booking.EmployeeAvatarImageId),
		}
	}

	return getDashboardBookingsResp{
		Bookings: bookings,
	}
}

func mapToEmployeeResp(id *int, firstName, lastName *string, avatarImageId *uuid.UUID) *employeeResp {
	if id == nil {
		return nil
	}

	return &employeeResp{
		Id:        *id,
		FirstName: firstName,
		LastName:  lastName,
		AvatarUrl: mediaServ.NewURL(avatarImageId, mediaServ.VariantSmall),
	}
}

func mapToDashboardStatisticsResp(in merchantServ.GetDashboardStatisticsResult) dashboardStatisticsResp {
	return dashboardStatisticsResp{
		PeriodStart:           in.PeriodStart.Format(time.DateOnly),
		PeriodEnd:             in.PeriodEnd.Format(time.DateOnly),
		RevenueSum:            in.Statistics.RevenueSum,
		RevenueChange:         in.Statistics.RevenueChange,
		Bookings:              in.Statistics.Bookings,
		BookingsChange:        in.Statistics.BookingsChange,
		Cancellations:         in.Statistics.Cancellations,
		CancellationsChange:   in.Statistics.CancellationsChange,
		AverageDuration:       in.Statistics.AverageDuration,
		AverageDurationChange: in.Statistics.AverageDurationChange,
	}
}

func mapToDashboardRevenueResp(in domain.DashboardRevenue) dashboardRevenueResp {
	revenue := make([]revenueStatResp, len(in.Revenue))
	for i, stat := range in.Revenue {
		revenue[i] = revenueStatResp{
			Value:          stat.Value,
			FormattedValue: stat.Value.ToFormatted(),
			Day:            stat.Day.Format(time.DateOnly),
		}
	}

	return dashboardRevenueResp{
		PeriodStart: in.PeriodStart.Format(time.DateOnly),
		PeriodEnd:   in.PeriodEnd.Format(time.DateOnly),
		Revenue:     revenue,
	}
}

func mapToCheckUrlInput(in checkUrlReq) merchantServ.CheckUrlInput {
	return merchantServ.CheckUrlInput{
		Name: in.Name,
	}
}

func mapToCheckUrlResp(in string) checkUrlResp {
	return checkUrlResp{
		Name: in,
	}
}

func mapToMerchantProfileSettings(in merchantProfileSettingsReq) domain.MerchantProfileSettings {
	return domain.MerchantProfileSettings{
		Introduction: in.Introduction,
		Announcement: in.Announcement,
		AboutUs:      in.AboutUs,
		ParkingInfo:  in.ParkingInfo,
		PaymentInfo:  in.PaymentInfo,
		CurrencyCode: in.CurrencyCode,
	}
}

func mapToMerchantProfileSettingsResp(in domain.MerchantProfileSettings) merchantProfileSettingsResp {
	return merchantProfileSettingsResp{
		Introduction: in.Introduction,
		Announcement: in.Announcement,
		AboutUs:      in.AboutUs,
		ParkingInfo:  in.ParkingInfo,
		PaymentInfo:  in.PaymentInfo,
		CurrencyCode: in.CurrencyCode,
		LogoUrl:      mediaServ.NewURL(in.LogoImageId, mediaServ.VariantSmall),
	}
}

func mapToSchedulingSettings(in schedulingSettingsReq) domain.SchedulingSettings {
	return domain.SchedulingSettings{
		CancelDeadline:   in.CancelDeadline,
		BookingWindowMin: in.BookingWindowMin,
		BookingWindowMax: in.BookingWindowMax,
		BufferTime:       in.BufferTime,
		ApprovalPolicy:   in.ApprovalPolicy,
	}
}

func mapToSchedulingSettingsResp(in domain.SchedulingSettings) schedulingSettingsResp {
	return schedulingSettingsResp{
		CancelDeadline:   in.CancelDeadline,
		BookingWindowMin: in.BookingWindowMin,
		BookingWindowMax: in.BookingWindowMax,
		BufferTime:       in.BufferTime,
		ApprovalPolicy:   in.ApprovalPolicy,
	}
}

func mapToBusinessHoursResp(in domain.BusinessHours) map[int][]timeSlotResp {
	businessHours := make(map[int][]timeSlotResp, len(in))

	for day, slots := range in {
		timeSlots := make([]timeSlotResp, len(slots))

		for i, s := range slots {
			timeSlots[i] = timeSlotResp{
				StartTime: s.StartTime.Format("15:04"),
				EndTime:   s.FormatEnd(),
			}
		}

		businessHours[day] = timeSlots
	}

	return businessHours
}

func mapToBusinessHours(in map[int][]timeSlotResp) (domain.BusinessHours, error) {
	businessHours := make(domain.BusinessHours, len(in))

	for day, slots := range in {
		if day < 0 || day > 6 {
			return nil, fmt.Errorf("invalid day of week: %d", day)
		}

		timeSlots := make([]domain.TimeSlot, len(slots))

		for i, s := range slots {
			startTime, err := time.Parse("15:04", s.StartTime)
			if err != nil {
				return nil, err
			}

			// 24:00 marks the end of the day and is stored as 00:00 in the domain
			endTime, err := time.Parse("15:04", strings.Replace(s.EndTime, "24:00", "00:00", 1))
			if err != nil {
				return nil, err
			}

			timeSlots[i] = domain.TimeSlot{
				StartTime: startTime,
				EndTime:   endTime,
			}
		}

		businessHours[day] = timeSlots
	}

	return businessHours, nil
}

func mapToGetNormalizedBusinessHoursResp(in domain.BusinessHours) map[int]timeSlotResp {
	businessHours := make(map[int]timeSlotResp, len(in))

	for day, ts := range in {
		businessHours[day] = timeSlotResp{
			StartTime: ts[0].StartTime.Format("15:04"),
			EndTime:   ts[0].FormatEnd(),
		}
	}

	return businessHours
}

func mapToGetTeamMembersForCalendarResp(in []domain.Employee) []getTeamMembersForCalendarResp {
	teamMembers := make([]getTeamMembersForCalendarResp, len(in))

	for i, m := range in {
		teamMembers[i] = getTeamMembersForCalendarResp{
			Id:        m.Id,
			FirstName: *m.FirstName,
			LastName:  *m.LastName,
			AvatarUrl: mediaServ.NewURL(m.AvatarImageId, mediaServ.VariantSmall),
		}
	}

	return teamMembers
}

func mapToGetServicesForCalendarResp(in []domain.ServicesGroupedByCategoriesForCalendar) []getServicesForCalendarResp {
	servicesGroupedByCategories := make([]getServicesForCalendarResp, len(in))

	for i, c := range in {
		services := make([]calendarServiceResp, len(c.Services))

		for j, s := range c.Services {
			services[j] = calendarServiceResp{
				Id:              s.Id,
				Name:            s.Name,
				Duration:        s.Duration,
				Price:           currencyx.FormatPrice(s.Price),
				PriceType:       s.PriceType,
				Color:           s.Color,
				BookingType:     s.BookingType,
				MaxParticipants: s.MaxParticipants,
				EmployeeIds:     s.EmployeeIds,
			}
		}

		servicesGroupedByCategories[i] = getServicesForCalendarResp{
			Id:       c.Id,
			Name:     c.Name,
			Services: services,
		}
	}

	return servicesGroupedByCategories
}

func mapToGetCustomersForCalendarResp(in []domain.CustomerForCalendar) []getCustomersForCalendarResp {
	customers := make([]getCustomersForCalendarResp, len(in))

	for i, m := range in {
		customers[i] = getCustomersForCalendarResp{
			CustomerId:  m.CustomerId,
			FirstName:   m.FirstName,
			LastName:    m.LastName,
			Email:       m.Email,
			PhoneNumber: m.PhoneNumber,
			BirthDay:    m.BirthDay,
			IsDummy:     m.IsDummy,
			LastVisited: m.LastVisited,
			AvatarUrl:   mediaServ.NewURL(m.AvatarImageId, mediaServ.VariantSmall),
		}
	}

	return customers
}

func mapToGetCalendarEventsResp(in domain.CalendarEvents) getCalendarEventsResp {
	bookings := make([]bookingForCalendar, len(in.Bookings))

	for i, b := range in.Bookings {
		bookings[i] = mapToBookingForCalendarResp(b)
	}

	blockedTimes := make([]blockedTime, len(in.BlockedTimes))

	for i, b := range in.BlockedTimes {
		var blockedDay *string
		if b.BlockedDay != nil {
			formatted := b.BlockedDay.Format(time.DateOnly)
			blockedDay = &formatted
		}

		blockedTimes[i] = blockedTime{
			ID:                b.ID,
			EmployeeIds:       b.EmployeeIds,
			IsUnassigned:      len(b.EmployeeIds) == 0,
			Name:              b.Name,
			FromDate:          b.FromDate,
			ToDate:            b.ToDate,
			BlockedDay:        blockedDay,
			IsAllDay:          b.IsAllDay,
			Icon:              b.Icon,
			BlockedTimeTypeId: b.BlockedTimeTypeId,
		}
	}

	return getCalendarEventsResp{
		Bookings:     bookings,
		BlockedTimes: blockedTimes,
	}
}

func mapToBookingForCalendarResp(in domain.BookingForCalendar) bookingForCalendar {
	participants := make([]bookingParticipantForCalendar, len(in.Participants))
	for i, p := range in.Participants {
		participants[i] = bookingParticipantForCalendar{
			Id:           p.Id,
			CustomerId:   p.CustomerId,
			FirstName:    p.FirstName,
			LastName:     p.LastName,
			CustomerNote: p.CustomerNote,
			Status:       p.Status,
			AvatarUrl:    mediaServ.NewURL(p.AvatarImageId, mediaServ.VariantSmall),
		}
	}

	phases := make([]bookingPhaseForCalendar, len(in.Phases))
	for i, phase := range in.Phases {
		phases[i] = bookingPhaseForCalendar{
			Duration:  int(phase.ToDate.Sub(phase.FromDate).Minutes()),
			PhaseType: phase.PhaseType,
		}
	}

	return bookingForCalendar{
		ID:              in.ID,
		BookingType:     in.BookingType,
		BookingStatus:   in.BookingStatus,
		FromDate:        in.FromDate,
		ToDate:          in.ToDate,
		IsRecurring:     in.IsRecurring,
		Duration:        int(in.ToDate.Sub(in.FromDate).Minutes()),
		MerchantNote:    in.MerchantNote,
		EmployeeId:      in.EmployeeId,
		IsUnassigned:    in.IsUnassigned,
		ServiceId:       in.ServiceId,
		ServiceName:     in.ServiceName,
		ServiceColor:    in.ServiceColor,
		MaxParticipants: in.MaxParticipants,
		PricePerPerson:  in.PricePerPerson.ToFormatted(),
		PriceType:       in.PriceType,
		Participants:    participants,
		Phases:          phases,
	}
}

func mapToUploadInput(in createUploadReq) mediaServ.UploadInput {
	return mediaServ.UploadInput{
		ContentType: in.ContentType,
		Size:        in.Size,
	}
}

func mapToUploadResp(in mediaServ.UploadResult) uploadResp {
	headers := make(map[string]string, len(in.Request.Headers))
	for key := range in.Request.Headers {
		headers[key] = in.Request.Headers.Get(key)
	}

	return uploadResp{
		ImageId:   in.ImageId,
		UploadUrl: in.Request.URL,
		Method:    in.Request.Method,
		Headers:   headers,
		ExpiresAt: in.Request.ExpiresAt,
	}
}

func mapToPriceChangeResp(in merchantServ.PriceChange) priceChangeResp {
	return priceChangeResp{
		OldPrice:  in.OldPrice,
		NewPrice:  in.NewPrice,
		IsRounded: in.IsRounded,
	}
}

func mapToCurrencyChangePreviewResp(in merchantServ.CurrencyChangePreview) currencyChangePreviewResp {
	services := make([]servicePriceChangeResp, len(in.Services))

	for i, service := range in.Services {
		var price *priceChangeResp
		if service.Price != nil {
			resp := mapToPriceChangeResp(*service.Price)
			price = &resp
		}

		employeePrices := make([]employeePriceChangeResp, len(service.EmployeePrices))
		for j, ep := range service.EmployeePrices {
			employeePrices[j] = employeePriceChangeResp{
				EmployeeId:      ep.EmployeeId,
				FirstName:       ep.FirstName,
				LastName:        ep.LastName,
				AvatarUrl:       mediaServ.NewURL(ep.AvatarImageId, mediaServ.VariantSmall),
				priceChangeResp: mapToPriceChangeResp(ep.PriceChange),
			}
		}

		services[i] = servicePriceChangeResp{
			Id:             service.ServiceId,
			Name:           service.Name,
			Price:          price,
			EmployeePrices: employeePrices,
		}
	}

	return currencyChangePreviewResp{
		RoundedCount:  in.RoundedCount,
		UnlistedCount: in.UnlistedCount,
		Services:      services,
	}
}

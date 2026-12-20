package dashboard

import (
	"time"

	blockedtimeServ "github.com/miketsu-inc/reservations/backend/internal/service/blockedtime"
	bookingServ "github.com/miketsu-inc/reservations/backend/internal/service/booking"
)

func mapToTotalsResp(in bookingServ.StatisticsTotals, showRevenue bool) totalsResp {
	resp := totalsResp{
		Bookings:        in.Bookings,
		Cancellations:   in.Cancellations,
		NoShows:         in.NoShows,
		NewCustomers:    in.NewCustomers,
		BookedMinutes:   in.BookedMinutes,
		CapacityMinutes: in.CapacityMinutes,
	}
	if showRevenue {
		revenue := in.Revenue
		resp.Revenue = &revenue
	}
	return resp
}

func mapToOverviewResp(in bookingServ.Statistics) overviewResp {
	days := make([]dayResp, len(in.Days))
	for i, day := range in.Days {
		days[i] = dayResp{
			Date:       day.Date.Format(time.DateOnly),
			Open:       day.Open,
			totalsResp: mapToTotalsResp(day.StatisticsTotals, in.ShowRevenue),
		}
	}

	team := make([]memberResp, len(in.Team))
	for i, member := range in.Team {
		team[i] = memberResp{
			Id:              member.Id,
			FirstName:       member.FirstName,
			LastName:        member.LastName,
			Role:            member.Role,
			AwayToday:       member.AwayToday,
			Bookings:        member.Bookings,
			NoShows:         member.NoShows,
			BookedMinutes:   member.BookedMinutes,
			CapacityMinutes: member.CapacityMinutes,
		}
		if in.ShowRevenue {
			revenue := member.Revenue
			team[i].Revenue = &revenue
		}
	}

	return overviewResp{
		PeriodStart:  in.PeriodStart.Format(time.DateOnly),
		PeriodEnd:    in.PeriodEnd.Format(time.DateOnly),
		CurrencyCode: in.CurrencyCode,
		ShowRevenue:  in.ShowRevenue,
		Current:      mapToTotalsResp(in.Current, in.ShowRevenue),
		Previous:     mapToTotalsResp(in.Previous, in.ShowRevenue),
		Days:         days,
		Team:         team,
	}
}

func mapToTimeOffResp(entries []blockedtimeServ.TimeOff) []timeOffResp {
	resp := make([]timeOffResp, len(entries))
	for i, entry := range entries {
		resp[i] = timeOffResp{
			EmployeeId: entry.EmployeeId,
			FirstName:  entry.FirstName,
			LastName:   entry.LastName,
			Reason:     entry.Reason,
			Day:        entry.Day.Format(time.DateOnly),
		}
	}

	return resp
}

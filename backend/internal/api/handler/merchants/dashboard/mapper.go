package dashboard

import (
	"fmt"
	"time"

	blockedtimeServ "github.com/miketsu-inc/reservations/backend/internal/service/blockedtime"
	bookingServ "github.com/miketsu-inc/reservations/backend/internal/service/booking"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
)

func formatRevenue(value float64, currencyCode string) (*currencyx.FormattedPrice, error) {
	formatted, err := currencyx.NewFormattedPrice(value, currencyCode)
	if err != nil {
		return nil, fmt.Errorf("format revenue: %w", err)
	}

	return &formatted, nil
}

func mapToTotalsResp(in bookingServ.StatisticsTotals, showRevenue bool, currencyCode string) (totalsResp, error) {
	resp := totalsResp{
		Bookings:        in.Bookings,
		Cancellations:   in.Cancellations,
		NoShows:         in.NoShows,
		NewCustomers:    in.NewCustomers,
		BookedMinutes:   in.BookedMinutes,
		CapacityMinutes: in.CapacityMinutes,
	}

	if showRevenue {
		formatted, err := formatRevenue(in.Revenue, currencyCode)
		if err != nil {
			return totalsResp{}, err
		}

		revenue := in.Revenue
		resp.Revenue = &revenue
		resp.FormattedRevenue = formatted
	}

	return resp, nil
}

func mapToOverviewResp(in bookingServ.Statistics) (overviewResp, error) {
	mapTotals := func(totals bookingServ.StatisticsTotals) (totalsResp, error) {
		return mapToTotalsResp(totals, in.ShowRevenue, in.CurrencyCode)
	}

	current, err := mapTotals(in.Current)
	if err != nil {
		return overviewResp{}, err
	}

	previous, err := mapTotals(in.Previous)
	if err != nil {
		return overviewResp{}, err
	}

	days := make([]dayResp, len(in.Days))
	for i, day := range in.Days {
		totals, err := mapTotals(day.StatisticsTotals)
		if err != nil {
			return overviewResp{}, err
		}

		days[i] = dayResp{
			Date:       day.Date.Format(time.DateOnly),
			Open:       day.Open,
			totalsResp: totals,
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
			team[i].FormattedRevenue, err = formatRevenue(member.Revenue, in.CurrencyCode)
			if err != nil {
				return overviewResp{}, err
			}
		}
	}

	return overviewResp{
		PeriodStart:  in.PeriodStart.Format(time.DateOnly),
		PeriodEnd:    in.PeriodEnd.Format(time.DateOnly),
		CurrencyCode: in.CurrencyCode,
		ShowRevenue:  in.ShowRevenue,
		Current:      current,
		Previous:     previous,
		Days:         days,
		Team:         team,
	}, nil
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

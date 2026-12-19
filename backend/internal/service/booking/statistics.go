package booking

import (
	"context"
	"slices"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/timeutil"
)

type StatisticsTotals struct {
	Bookings        int
	Cancellations   int
	NoShows         int
	NewCustomers    int
	Revenue         float64
	BookedMinutes   int
	CapacityMinutes int
}

type StatisticsDay struct {
	Date time.Time
	// the business is open on this weekday
	Open bool
	StatisticsTotals
}

type MemberStatistics struct {
	Id              int
	FirstName       string
	LastName        string
	Role            types.EmployeeRole
	AwayToday       bool
	Bookings        int
	NoShows         int
	Revenue         float64
	BookedMinutes   int
	CapacityMinutes int
}

type Statistics struct {
	PeriodStart  time.Time
	PeriodEnd    time.Time
	CurrencyCode string
	ShowRevenue  bool
	Current      StatisticsTotals
	Previous     StatisticsTotals
	Days         []StatisticsDay
	Team         []MemberStatistics
}

// GetStatistics sums up the last period days, today included, next to the
// period before them. Days follow the business's time zone, and working hours
// are the business hours minus each member's blocked time.
func (s *Service) GetStatistics(ctx context.Context, period int) (Statistics, error) {
	actor := actor.MustGetFromContext(ctx)
	tz := actor.Timezone

	today := timeutil.StartOfDay(time.Now(), tz)
	start := today.AddDate(0, 0, -(period - 1))
	end := today.AddDate(0, 0, 1)
	prevStart := start.AddDate(0, 0, -period)

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return Statistics{}, err
	}

	businessHours, err := s.merchantRepo.GetBusinessHours(ctx, actor.MerchantId, location.Id)
	if err != nil {
		return Statistics{}, err
	}

	employees, err := s.teamRepo.GetActiveEmployees(ctx, actor.MerchantId)
	if err != nil {
		return Statistics{}, err
	}

	bookings, err := s.bookingRepo.GetBookingsForStatistics(ctx, actor.MerchantId, prevStart.UTC(), end.UTC())
	if err != nil {
		return Statistics{}, err
	}

	firstVisits, err := s.bookingRepo.GetFirstVisits(ctx, actor.MerchantId, prevStart.UTC(), end.UTC())
	if err != nil {
		return Statistics{}, err
	}

	employeeIds := make([]int, len(employees))
	for i, employee := range employees {
		employeeIds[i] = employee.Id
	}

	dates := timeutil.NewDateRange(prevStart, end, tz)
	blockedTimes, err := s.blockedTimeRepo.GetBlockedTimesByEmployees(ctx, actor.MerchantId, employeeIds,
		dates.StartTime, dates.EndTime, dates.StartDay, dates.EndDay)
	if err != nil {
		return Statistics{}, err
	}

	stats := buildStatistics(statisticsInput{
		tz:            tz,
		prevStart:     prevStart,
		start:         start,
		end:           end,
		today:         today,
		currencyCode:  actor.CurrencyCode,
		businessHours: businessHours,
		employees:     employees,
		bookings:      bookings,
		firstVisits:   firstVisits,
		blockedTimes:  blockedTimes,
	})

	// revenue is the owner's business, everyone else gets the numbers without it
	stats.ShowRevenue = permission.For(actor).Do(permission.ViewRevenue)
	if !stats.ShowRevenue {
		stats.hideRevenue()
	}

	return stats, nil
}

func (s *Statistics) hideRevenue() {
	s.Current.Revenue = 0
	s.Previous.Revenue = 0
	for i := range s.Days {
		s.Days[i].Revenue = 0
	}
	for i := range s.Team {
		s.Team[i].Revenue = 0
	}
}

type statisticsInput struct {
	tz *time.Location
	// local midnights, the previous period runs from prevStart to start and
	// the current one from start to end
	prevStart, start, end, today time.Time
	currencyCode                 string
	businessHours                domain.BusinessHours
	employees                    []domain.Employee
	bookings                     []domain.BookingForStatistics
	firstVisits                  []time.Time
	blockedTimes                 map[int][]domain.BlockedTimes
}

var roleOrder = map[types.EmployeeRole]int{
	types.EmployeeRoleOwner: 0,
	types.EmployeeRoleAdmin: 1,
	types.EmployeeRoleStaff: 2,
}

func valueOrEmpty(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func buildStatistics(in statisticsInput) Statistics {
	dayCount := timeutil.DaysBetween(in.prevStart, in.end)
	periodDays := timeutil.DaysBetween(in.start, in.end)

	days := make([]StatisticsDay, dayCount)
	for i := range days {
		date := in.prevStart.AddDate(0, 0, i)
		days[i] = StatisticsDay{Date: date, Open: in.businessHours.OpenMinutes(date) > 0}
	}

	// owners first, then admins and staff
	employees := slices.Clone(in.employees)
	slices.SortStableFunc(employees, func(a, b domain.Employee) int {
		return roleOrder[a.Role] - roleOrder[b.Role]
	})

	team := make([]MemberStatistics, len(employees))
	memberIndex := make(map[int]int, len(employees))
	for i, employee := range employees {
		team[i] = MemberStatistics{
			Id:        employee.Id,
			FirstName: valueOrEmpty(employee.FirstName),
			LastName:  valueOrEmpty(employee.LastName),
			Role:      employee.Role,
		}
		memberIndex[employee.Id] = i
	}

	dayOf := func(t time.Time) (int, bool) {
		i := timeutil.DaysBetween(in.prevStart, timeutil.StartOfDay(t, in.tz))
		return i, i >= 0 && i < dayCount
	}
	inCurrent := func(i int) bool { return i >= dayCount-periodDays }

	for _, booking := range in.bookings {
		i, ok := dayOf(booking.FromDate)
		if !ok {
			continue
		}
		day := &days[i]

		if booking.Cancelled {
			day.Cancellations++
			continue
		}

		day.Bookings++
		if booking.NoShow {
			day.NoShows++
		}

		revenue := 0.0
		if !booking.NoShow && booking.CurrencyCode == in.currencyCode {
			revenue = booking.TotalPrice
			day.Revenue += revenue
		}

		if booking.EmployeeId == nil {
			continue
		}
		m, ok := memberIndex[*booking.EmployeeId]
		if !ok {
			continue
		}

		// a no-show still held the slot, so it counts as booked time
		minutes := int(booking.ToDate.Sub(booking.FromDate).Minutes())
		day.BookedMinutes += minutes

		if inCurrent(i) {
			member := &team[m]
			member.Bookings++
			member.BookedMinutes += minutes
			member.Revenue += revenue
			if booking.NoShow {
				member.NoShows++
			}
		}
	}

	for _, visit := range in.firstVisits {
		if i, ok := dayOf(visit); ok {
			days[i].NewCustomers++
		}
	}

	todayIndex, _ := dayOf(in.today)
	for m := range team {
		member := &team[m]
		blocked := in.blockedTimes[member.Id]

		allDayOff := map[int]bool{}
		for _, b := range blocked {
			if !b.IsAllDay || b.BlockedDay == nil {
				continue
			}
			// all-day blocks are stored as plain dates
			day := time.Date(b.BlockedDay.Year(), b.BlockedDay.Month(), b.BlockedDay.Day(), 0, 0, 0, 0, in.tz)
			if i, ok := dayOf(day); ok {
				allDayOff[i] = true
			}
		}

		member.AwayToday = allDayOff[todayIndex] && days[todayIndex].Open

		for i := range days {
			if allDayOff[i] {
				continue
			}

			capacity := in.businessHours.OpenMinutes(days[i].Date) - blockedMinutes(in.businessHours, blocked, days[i].Date)
			capacity = max(capacity, 0)

			days[i].CapacityMinutes += capacity
			if inCurrent(i) {
				member.CapacityMinutes += capacity
			}
		}
	}

	var previous, current StatisticsTotals
	for i, day := range days {
		totals := &previous
		if inCurrent(i) {
			totals = &current
		}
		totals.add(day.StatisticsTotals)
	}

	return Statistics{
		PeriodStart:  in.start,
		PeriodEnd:    in.today,
		CurrencyCode: in.currencyCode,
		Current:      current,
		Previous:     previous,
		Days:         days[dayCount-periodDays:],
		Team:         team,
	}
}

func (t *StatisticsTotals) add(other StatisticsTotals) {
	t.Bookings += other.Bookings
	t.Cancellations += other.Cancellations
	t.NoShows += other.NoShows
	t.NewCustomers += other.NewCustomers
	t.Revenue += other.Revenue
	t.BookedMinutes += other.BookedMinutes
	t.CapacityMinutes += other.CapacityMinutes
}

// minutes of partial-day blocked time that fall into the business hours of a day
func blockedMinutes(businessHours domain.BusinessHours, blocked []domain.BlockedTimes, date time.Time) int {
	minutes := 0
	open := businessHours.OpenRanges(date)

	for _, b := range blocked {
		if b.IsAllDay || b.FromDate == nil || b.ToDate == nil {
			continue
		}

		for _, slot := range open {
			from := maxTime(slot.From, *b.FromDate)
			to := minTime(slot.To, *b.ToDate)
			if to.After(from) {
				minutes += int(to.Sub(from).Minutes())
			}
		}
	}

	return minutes
}

func maxTime(a, b time.Time) time.Time {
	if a.After(b) {
		return a
	}
	return b
}

func minTime(a, b time.Time) time.Time {
	if a.Before(b) {
		return a
	}
	return b
}

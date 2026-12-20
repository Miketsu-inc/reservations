package booking

import (
	"cmp"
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
	Open bool
	StatisticsTotals
}

type MemberStatistics struct {
	Id              int
	FirstName       *string
	LastName        *string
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

	firstVisits, err := s.customerRepo.GetFirstVisits(ctx, actor.MerchantId, prevStart.UTC(), end.UTC())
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

	stats.ShowRevenue = permission.For(actor).Do(permission.ViewRevenue)

	return stats, nil
}

type statisticsInput struct {
	tz                           *time.Location
	prevStart, start, end, today time.Time
	currencyCode                 string
	businessHours                domain.BusinessHours
	employees                    []domain.Employee
	bookings                     []domain.BookingForStatistics
	firstVisits                  []time.Time
	blockedTimes                 map[int][]domain.BlockedTimes
}

// the previous period and the current one share one list of days, oldest first
type statisticsBuilder struct {
	in           statisticsInput
	days         []StatisticsDay
	openHours    [][]timeRange
	firstCurrent int
	team         []MemberStatistics
	memberIndex  map[int]int
}

func buildStatistics(in statisticsInput) Statistics {
	b := newStatisticsBuilder(in)
	b.countBookings()
	b.countNewCustomers()
	b.addWorkingHours()

	return b.result()
}

func newStatisticsBuilder(in statisticsInput) *statisticsBuilder {
	dayCount := timeutil.DaysBetween(in.prevStart, in.end)
	b := &statisticsBuilder{
		in:           in,
		days:         make([]StatisticsDay, dayCount),
		openHours:    make([][]timeRange, dayCount),
		firstCurrent: timeutil.DaysBetween(in.prevStart, in.start),
		memberIndex:  make(map[int]int, len(in.employees)),
	}

	for i := range b.days {
		date := in.prevStart.AddDate(0, 0, i)
		b.openHours[i] = openHours(in.businessHours, date)
		b.days[i] = StatisticsDay{Date: date, Open: len(b.openHours[i]) > 0}
	}

	employees := slices.Clone(in.employees)
	slices.SortStableFunc(employees, func(a, b domain.Employee) int {
		return cmp.Compare(a.Role.Rank(), b.Role.Rank())
	})

	b.team = make([]MemberStatistics, len(employees))
	for i, employee := range employees {
		b.team[i] = MemberStatistics{
			Id:        employee.Id,
			FirstName: employee.FirstName,
			LastName:  employee.LastName,
			Role:      employee.Role,
		}
		b.memberIndex[employee.Id] = i
	}

	return b
}

// the index can fall outside the days, check it with hasDay
func (b *statisticsBuilder) dayIndex(t time.Time) int {
	return timeutil.DaysBetween(b.in.prevStart, timeutil.StartOfDay(t, b.in.tz))
}

func (b *statisticsBuilder) hasDay(i int) bool {
	return i >= 0 && i < len(b.days)
}

func (b *statisticsBuilder) member(employeeId *int) *MemberStatistics {
	if employeeId == nil {
		return nil
	}

	i, ok := b.memberIndex[*employeeId]
	if !ok {
		return nil
	}

	return &b.team[i]
}

func (b *statisticsBuilder) countBookings() {
	for _, booking := range b.in.bookings {
		i := b.dayIndex(booking.FromDate)
		if !b.hasDay(i) {
			continue
		}
		day := &b.days[i]

		day.Cancellations += booking.Cancellations
		if booking.Bookings == 0 {
			continue
		}

		day.Bookings += booking.Bookings
		day.NoShows += booking.NoShows

		// the total price already leaves out cancelled and no-show participants,
		// only a booking where everyone no-showed needs to be skipped
		revenue := 0.0
		if booking.Bookings > booking.NoShows && booking.CurrencyCode == b.in.currencyCode {
			revenue = booking.TotalPrice
			day.Revenue += revenue
		}

		member := b.member(booking.EmployeeId)
		if member == nil {
			continue
		}

		// a no-show still held the slot, and a group booking takes the
		// employee's time once however many joined
		minutes := int(booking.ToDate.Sub(booking.FromDate).Minutes())
		day.BookedMinutes += minutes

		if i >= b.firstCurrent {
			member.Bookings += booking.Bookings
			member.NoShows += booking.NoShows
			member.BookedMinutes += minutes
			member.Revenue += revenue
		}
	}
}

func (b *statisticsBuilder) countNewCustomers() {
	for _, visit := range b.in.firstVisits {
		if i := b.dayIndex(visit); b.hasDay(i) {
			b.days[i].NewCustomers++
		}
	}
}

func (b *statisticsBuilder) addWorkingHours() {
	today := b.dayIndex(b.in.today)

	for m := range b.team {
		member := &b.team[m]
		minutes, dayOff := b.workingMinutes(b.in.blockedTimes[member.Id])

		member.AwayToday = dayOff[today] && b.days[today].Open

		for i, worked := range minutes {
			b.days[i].CapacityMinutes += worked
			if i >= b.firstCurrent {
				member.CapacityMinutes += worked
			}
		}
	}
}

// working minutes per day are the open hours minus the member's time off
func (b *statisticsBuilder) workingMinutes(blocked []domain.BlockedTimes) ([]int, []bool) {
	minutes := make([]int, len(b.days))
	dayOff := make([]bool, len(b.days))

	for i, open := range b.openHours {
		for _, slot := range open {
			minutes[i] += slot.minutes()
		}
	}

	for _, bt := range blocked {
		if bt.IsAllDay {
			if bt.BlockedDay == nil {
				continue
			}
			if i := b.dayIndex(timeutil.DateIn(*bt.BlockedDay, b.in.tz)); b.hasDay(i) {
				dayOff[i] = true
			}
			continue
		}

		if bt.FromDate == nil || bt.ToDate == nil {
			continue
		}

		// a block can span several days
		block := timeRange{from: *bt.FromDate, to: *bt.ToDate}
		first := max(b.dayIndex(block.from), 0)
		last := min(b.dayIndex(block.to), len(b.days)-1)
		for i := first; i <= last; i++ {
			for _, slot := range b.openHours[i] {
				minutes[i] -= slot.overlap(block).minutes()
			}
		}
	}

	for i := range minutes {
		if dayOff[i] {
			minutes[i] = 0
		}
		minutes[i] = max(minutes[i], 0)
	}

	return minutes, dayOff
}

func (b *statisticsBuilder) result() Statistics {
	var previous, current StatisticsTotals
	for i, day := range b.days {
		if i < b.firstCurrent {
			previous.add(day.StatisticsTotals)
		} else {
			current.add(day.StatisticsTotals)
		}
	}

	return Statistics{
		PeriodStart:  b.in.start,
		PeriodEnd:    b.in.today,
		CurrencyCode: b.in.currencyCode,
		Current:      current,
		Previous:     previous,
		Days:         b.days[b.firstCurrent:],
		Team:         b.team,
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

type timeRange struct {
	from, to time.Time
}

func openHours(businessHours domain.BusinessHours, date time.Time) []timeRange {
	year, month, day := date.Date()
	slots := businessHours[int(date.Weekday())]

	ranges := make([]timeRange, len(slots))
	for i, slot := range slots {
		ranges[i].from, ranges[i].to = slot.On(year, month, day, date.Location())
	}

	return ranges
}

func (r timeRange) minutes() int {
	if !r.to.After(r.from) {
		return 0
	}

	return int(r.to.Sub(r.from).Minutes())
}

func (r timeRange) overlap(other timeRange) timeRange {
	from, to := r.from, r.to
	if other.from.After(from) {
		from = other.from
	}
	if other.to.Before(to) {
		to = other.to
	}

	return timeRange{from: from, to: to}
}

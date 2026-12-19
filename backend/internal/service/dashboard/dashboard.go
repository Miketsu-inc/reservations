package dashboard

import (
	"context"
	"sort"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	"github.com/miketsu-inc/reservations/backend/internal/types"
)

const (
	timeOffWindowDays     = 30
	customersDueBackLimit = 5
)

type Service struct {
	dashboardRepo domain.DashboardRepository
	merchantRepo  domain.MerchantRepository
	locationRepo  domain.LocationRepository
}

func NewService(dashboard domain.DashboardRepository, merchant domain.MerchantRepository, location domain.LocationRepository) *Service {
	return &Service{
		dashboardRepo: dashboard,
		merchantRepo:  merchant,
		locationRepo:  location,
	}
}

type Totals struct {
	Bookings        int
	Cancellations   int
	NoShows         int
	NewCustomers    int
	Revenue         float64
	BookedMinutes   int
	CapacityMinutes int
}

type Day struct {
	Date time.Time
	// the business is open on this weekday
	Open bool
	Totals
}

type Member struct {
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

type Overview struct {
	PeriodStart  time.Time
	PeriodEnd    time.Time
	CurrencyCode string
	ShowRevenue  bool
	Current      Totals
	Previous     Totals
	Days         []Day
	Team         []Member
	Reviews      domain.DashboardReviewCounts
}

func localMidnight(t time.Time, tz *time.Location) time.Time {
	local := t.In(tz)
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, tz)
}

// whole days between two local midnights, rounded so DST shifts don't matter
func daysBetween(from, to time.Time) int {
	hours := to.Sub(from).Hours()
	if hours < 0 {
		return -int(-hours/24 + 0.5)
	}
	return int(hours/24 + 0.5)
}

func (s *Service) GetOverview(ctx context.Context, period int) (Overview, error) {
	actor := actor.MustGetFromContext(ctx)
	tz := actor.Timezone

	today := localMidnight(time.Now(), tz)
	start := today.AddDate(0, 0, -(period - 1))
	end := today.AddDate(0, 0, 1)
	prevStart := start.AddDate(0, 0, -period)

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return Overview{}, err
	}

	businessHours, err := s.merchantRepo.GetBusinessHours(ctx, actor.MerchantId, location.Id)
	if err != nil {
		return Overview{}, err
	}

	employees, err := s.dashboardRepo.GetDashboardEmployees(ctx, actor.MerchantId)
	if err != nil {
		return Overview{}, err
	}

	bookings, err := s.dashboardRepo.GetDashboardBookings(ctx, actor.MerchantId, prevStart.UTC(), end.UTC())
	if err != nil {
		return Overview{}, err
	}

	firstVisits, err := s.dashboardRepo.GetFirstVisits(ctx, actor.MerchantId, prevStart.UTC(), end.UTC())
	if err != nil {
		return Overview{}, err
	}

	blockedTimes, err := s.dashboardRepo.GetDashboardBlockedTimes(ctx, actor.MerchantId, prevStart, today, prevStart.UTC(), end.UTC())
	if err != nil {
		return Overview{}, err
	}

	reviews, err := s.dashboardRepo.GetDashboardReviewCounts(ctx, actor.MerchantId, start.UTC())
	if err != nil {
		return Overview{}, err
	}

	overview := buildOverview(overviewInput{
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
	overview.Reviews = reviews

	// revenue is the owner's business, everyone else gets the page without it
	overview.ShowRevenue = permission.For(actor).Do(permission.ViewRevenue)
	if !overview.ShowRevenue {
		overview.hideRevenue()
	}

	return overview, nil
}

func (o *Overview) hideRevenue() {
	o.Current.Revenue = 0
	o.Previous.Revenue = 0
	for i := range o.Days {
		o.Days[i].Revenue = 0
	}
	for i := range o.Team {
		o.Team[i].Revenue = 0
	}
}

type overviewInput struct {
	tz *time.Location
	// local midnights, the previous period runs from prevStart to start and
	// the current one from start to end
	prevStart, start, end, today time.Time
	currencyCode                 string
	businessHours                domain.BusinessHours
	employees                    []domain.DashboardEmployee
	bookings                     []domain.DashboardBooking
	firstVisits                  []time.Time
	blockedTimes                 []domain.DashboardBlockedTime
}

func buildOverview(in overviewInput) Overview {
	dayCount := daysBetween(in.prevStart, in.end)
	periodDays := daysBetween(in.start, in.end)

	days := make([]Day, dayCount)
	for i := range days {
		date := in.prevStart.AddDate(0, 0, i)
		days[i] = Day{Date: date, Open: openMinutes(in.businessHours, date) > 0}
	}

	team := make([]Member, len(in.employees))
	memberIndex := make(map[int]int, len(in.employees))
	for i, employee := range in.employees {
		team[i] = Member{
			Id:        employee.Id,
			FirstName: employee.FirstName,
			LastName:  employee.LastName,
			Role:      employee.Role,
		}
		memberIndex[employee.Id] = i
	}

	dayOf := func(t time.Time) (int, bool) {
		i := daysBetween(in.prevStart, localMidnight(t, in.tz))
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

	allDayOff := make(map[int]map[int]bool, len(team))
	for _, blocked := range in.blockedTimes {
		if !blocked.IsAllDay || blocked.BlockedDay == nil {
			continue
		}
		blockedDay := time.Date(blocked.BlockedDay.Year(), blocked.BlockedDay.Month(), blocked.BlockedDay.Day(), 0, 0, 0, 0, in.tz)
		if i, ok := dayOf(blockedDay); ok {
			if allDayOff[blocked.EmployeeId] == nil {
				allDayOff[blocked.EmployeeId] = map[int]bool{}
			}
			allDayOff[blocked.EmployeeId][i] = true
		}
	}

	todayIndex, _ := dayOf(in.today)
	for m := range team {
		member := &team[m]
		member.AwayToday = allDayOff[member.Id][todayIndex] && days[todayIndex].Open

		for i := range days {
			if allDayOff[member.Id][i] {
				continue
			}

			capacity := openMinutes(in.businessHours, days[i].Date) - blockedMinutes(in, member.Id, days[i].Date)
			if capacity < 0 {
				capacity = 0
			}

			days[i].CapacityMinutes += capacity
			if inCurrent(i) {
				member.CapacityMinutes += capacity
			}
		}
	}

	var previous, current Totals
	for i, day := range days {
		totals := &previous
		if inCurrent(i) {
			totals = &current
		}
		totals.add(day.Totals)
	}

	return Overview{
		PeriodStart:  in.start,
		PeriodEnd:    in.today,
		CurrencyCode: in.currencyCode,
		Current:      current,
		Previous:     previous,
		Days:         days[dayCount-periodDays:],
		Team:         team,
	}
}

func (t *Totals) add(other Totals) {
	t.Bookings += other.Bookings
	t.Cancellations += other.Cancellations
	t.NoShows += other.NoShows
	t.NewCustomers += other.NewCustomers
	t.Revenue += other.Revenue
	t.BookedMinutes += other.BookedMinutes
	t.CapacityMinutes += other.CapacityMinutes
}

type interval struct {
	from, to time.Time
}

// the business hours of a local day as absolute times, a slot ending at
// 00:00 runs until midnight
func openIntervals(businessHours domain.BusinessHours, date time.Time) []interval {
	slots := businessHours[int(date.Weekday())]
	intervals := make([]interval, 0, len(slots))

	for _, slot := range slots {
		from := time.Date(date.Year(), date.Month(), date.Day(), slot.StartTime.Hour(), slot.StartTime.Minute(), 0, 0, date.Location())
		to := time.Date(date.Year(), date.Month(), date.Day(), slot.EndTime.Hour(), slot.EndTime.Minute(), 0, 0, date.Location())
		if !to.After(from) {
			to = date.AddDate(0, 0, 1)
		}
		intervals = append(intervals, interval{from: from, to: to})
	}

	return intervals
}

func openMinutes(businessHours domain.BusinessHours, date time.Time) int {
	minutes := 0
	for _, open := range openIntervals(businessHours, date) {
		minutes += int(open.to.Sub(open.from).Minutes())
	}
	return minutes
}

// minutes of an employee's partial-day blocked time that fall into the
// business hours of a day
func blockedMinutes(in overviewInput, employeeId int, date time.Time) int {
	minutes := 0
	open := openIntervals(in.businessHours, date)

	for _, blocked := range in.blockedTimes {
		if blocked.EmployeeId != employeeId || blocked.IsAllDay || blocked.FromDate == nil || blocked.ToDate == nil {
			continue
		}

		for _, slot := range open {
			from := maxTime(slot.from, *blocked.FromDate)
			to := minTime(slot.to, *blocked.ToDate)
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

type TimeOffEntry struct {
	EmployeeId int
	FirstName  string
	LastName   string
	Reason     string
	// first and last day off, both local dates
	Start time.Time
	End   time.Time
	Days  int
}

// Upcoming full days off for the next month. Consecutive days with the same
// reason are merged into one entry, also across days the business is closed.
func (s *Service) GetTimeOff(ctx context.Context) ([]TimeOffEntry, error) {
	actor := actor.MustGetFromContext(ctx)
	tz := actor.Timezone

	today := localMidnight(time.Now(), tz)
	last := today.AddDate(0, 0, timeOffWindowDays-1)

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return nil, err
	}

	businessHours, err := s.merchantRepo.GetBusinessHours(ctx, actor.MerchantId, location.Id)
	if err != nil {
		return nil, err
	}

	employees, err := s.dashboardRepo.GetDashboardEmployees(ctx, actor.MerchantId)
	if err != nil {
		return nil, err
	}

	blockedTimes, err := s.dashboardRepo.GetDashboardBlockedTimes(ctx, actor.MerchantId, today, last, today.UTC(), today.UTC())
	if err != nil {
		return nil, err
	}

	return groupTimeOff(blockedTimes, employees, businessHours, tz), nil
}

func groupTimeOff(blockedTimes []domain.DashboardBlockedTime, employees []domain.DashboardEmployee,
	businessHours domain.BusinessHours, tz *time.Location) []TimeOffEntry {

	names := make(map[int]domain.DashboardEmployee, len(employees))
	for _, employee := range employees {
		names[employee.Id] = employee
	}

	type dayOff struct {
		employeeId int
		reason     string
		date       time.Time
	}

	daysOff := make([]dayOff, 0, len(blockedTimes))
	for _, blocked := range blockedTimes {
		if !blocked.IsAllDay || blocked.BlockedDay == nil {
			continue
		}
		if _, ok := names[blocked.EmployeeId]; !ok {
			continue
		}
		date := time.Date(blocked.BlockedDay.Year(), blocked.BlockedDay.Month(), blocked.BlockedDay.Day(), 0, 0, 0, 0, tz)
		daysOff = append(daysOff, dayOff{employeeId: blocked.EmployeeId, reason: blocked.Reason, date: date})
	}

	sort.Slice(daysOff, func(i, j int) bool {
		a, b := daysOff[i], daysOff[j]
		if a.employeeId != b.employeeId {
			return a.employeeId < b.employeeId
		}
		if a.reason != b.reason {
			return a.reason < b.reason
		}
		return a.date.Before(b.date)
	})

	// days between two days off where the business is closed anyway
	closedBetween := func(from, to time.Time) bool {
		for d := from.AddDate(0, 0, 1); d.Before(to); d = d.AddDate(0, 0, 1) {
			if openMinutes(businessHours, d) > 0 {
				return false
			}
		}
		return true
	}

	entries := []TimeOffEntry{}
	for _, off := range daysOff {
		if n := len(entries); n > 0 {
			last := &entries[n-1]
			if last.EmployeeId == off.employeeId && last.Reason == off.reason {
				if !off.date.After(last.End) {
					continue
				}
				if closedBetween(last.End, off.date) {
					last.End = off.date
					last.Days++
					continue
				}
			}
		}

		employee := names[off.employeeId]
		entries = append(entries, TimeOffEntry{
			EmployeeId: off.employeeId,
			FirstName:  employee.FirstName,
			LastName:   employee.LastName,
			Reason:     off.reason,
			Start:      off.date,
			End:        off.date,
			Days:       1,
		})
	}

	sort.SliceStable(entries, func(i, j int) bool {
		return entries[i].Start.Before(entries[j].Start)
	})

	return entries
}

func (s *Service) GetCustomersDueBack(ctx context.Context) ([]domain.CustomerDueBack, error) {
	actor := actor.MustGetFromContext(ctx)

	return s.dashboardRepo.GetCustomersDueBack(ctx, actor.MerchantId, time.Now(), customersDueBackLimit)
}

func (s *Service) GetSetupProgress(ctx context.Context) (domain.SetupProgress, error) {
	actor := actor.MustGetFromContext(ctx)

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return domain.SetupProgress{}, err
	}

	return s.dashboardRepo.GetSetupProgress(ctx, actor.MerchantId, location.Id)
}

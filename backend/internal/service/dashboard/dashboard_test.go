package dashboard

import (
	"testing"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/stretchr/testify/assert"
)

var budapest, _ = time.LoadLocation("Europe/Budapest")

func clock(value string) time.Time {
	t, _ := time.Parse("15:04", value)
	return t
}

// open 09:00-17:00 Monday to Saturday, closed on Sunday
func weekdayHours() domain.BusinessHours {
	hours := domain.BusinessHours{0: {}}
	for day := 1; day <= 6; day++ {
		hours[day] = []domain.TimeSlot{{StartTime: clock("09:00"), EndTime: clock("17:00")}}
	}
	return hours
}

func at(day, hour int) time.Time {
	return time.Date(2026, time.December, day, hour, 0, 0, 0, budapest)
}

func date(day int) time.Time {
	return time.Date(2026, time.December, day, 0, 0, 0, 0, budapest)
}

func employeeId(id int) *int {
	return &id
}

// Monday 14 to Sunday 20 December is the current week, the 7 days before
// it the previous one
func weekInput() overviewInput {
	return overviewInput{
		tz:            budapest,
		prevStart:     date(7),
		start:         date(14),
		end:           date(21),
		today:         date(20),
		currencyCode:  "HUF",
		businessHours: weekdayHours(),
		employees: []domain.DashboardEmployee{
			{Id: 1, Role: types.EmployeeRoleOwner, FirstName: "Dóra", LastName: "Kiss"},
			{Id: 2, Role: types.EmployeeRoleStaff, FirstName: "Lili", LastName: "Nagy"},
		},
	}
}

func TestBuildOverview(t *testing.T) {
	t.Run("Splits the periods and counts each kind of booking", func(t *testing.T) {
		in := weekInput()
		in.bookings = []domain.DashboardBooking{
			{EmployeeId: employeeId(1), FromDate: at(14, 9), ToDate: at(14, 10), TotalPrice: 10000, CurrencyCode: "HUF"},
			{EmployeeId: employeeId(2), FromDate: at(15, 9), ToDate: at(15, 11), TotalPrice: 20000, CurrencyCode: "HUF", NoShow: true},
			{EmployeeId: employeeId(2), FromDate: at(15, 12), ToDate: at(15, 13), TotalPrice: 5000, CurrencyCode: "HUF", Cancelled: true},
			{EmployeeId: employeeId(1), FromDate: at(8, 9), ToDate: at(8, 10), TotalPrice: 7000, CurrencyCode: "HUF"},
		}
		in.firstVisits = []time.Time{at(14, 9), at(8, 9), at(9, 9)}

		overview := buildOverview(in)

		assert.Len(t, overview.Days, 7)
		assert.Equal(t, date(14), overview.Days[0].Date)

		assert.Equal(t, 2, overview.Current.Bookings)
		assert.Equal(t, 1, overview.Current.NoShows)
		assert.Equal(t, 1, overview.Current.Cancellations)
		assert.Equal(t, 1, overview.Current.NewCustomers)
		// the no-show brings no money in
		assert.Equal(t, 10000.0, overview.Current.Revenue)
		// but it still held two hours of Lili's time
		assert.Equal(t, 180, overview.Current.BookedMinutes)

		assert.Equal(t, 1, overview.Previous.Bookings)
		assert.Equal(t, 2, overview.Previous.NewCustomers)
		assert.Equal(t, 7000.0, overview.Previous.Revenue)

		lili := overview.Team[1]
		assert.Equal(t, 1, lili.Bookings)
		assert.Equal(t, 1, lili.NoShows)
		assert.Equal(t, 0.0, lili.Revenue)
		assert.Equal(t, 120, lili.BookedMinutes)
	})

	t.Run("Working hours follow business hours", func(t *testing.T) {
		overview := buildOverview(weekInput())

		// six open days of eight hours each, Sunday the 20th is closed
		assert.Equal(t, 6*8*60, overview.Team[0].CapacityMinutes)
		assert.Equal(t, 2*6*8*60, overview.Current.CapacityMinutes)
		assert.True(t, overview.Days[0].Open)
		assert.False(t, overview.Days[6].Open)
	})

	t.Run("Time off reduces working hours", func(t *testing.T) {
		in := weekInput()
		day := date(16)
		from, to := at(17, 13), at(17, 18)
		in.blockedTimes = []domain.DashboardBlockedTime{
			{EmployeeId: 2, Reason: "Holiday", IsAllDay: true, BlockedDay: &day},
			// only the four hours until closing count
			{EmployeeId: 2, Reason: "Dentist", FromDate: &from, ToDate: &to},
		}

		overview := buildOverview(in)

		assert.Equal(t, 6*8*60-8*60-4*60, overview.Team[1].CapacityMinutes)
		assert.Equal(t, 6*8*60, overview.Team[0].CapacityMinutes)
	})

	t.Run("Away today only on an open day off", func(t *testing.T) {
		in := weekInput()
		in.today = date(19)
		day := date(19)
		in.blockedTimes = []domain.DashboardBlockedTime{
			{EmployeeId: 1, Reason: "Sick leave", IsAllDay: true, BlockedDay: &day},
		}

		overview := buildOverview(in)

		assert.True(t, overview.Team[0].AwayToday)
		assert.False(t, overview.Team[1].AwayToday)
	})

	t.Run("Other currencies stay out of revenue", func(t *testing.T) {
		in := weekInput()
		in.bookings = []domain.DashboardBooking{
			{EmployeeId: employeeId(1), FromDate: at(14, 9), ToDate: at(14, 10), TotalPrice: 40, CurrencyCode: "EUR"},
		}

		overview := buildOverview(in)

		assert.Equal(t, 1, overview.Current.Bookings)
		assert.Equal(t, 0.0, overview.Current.Revenue)
	})

	t.Run("Hiding revenue clears every amount", func(t *testing.T) {
		in := weekInput()
		in.bookings = []domain.DashboardBooking{
			{EmployeeId: employeeId(1), FromDate: at(14, 9), ToDate: at(14, 10), TotalPrice: 10000, CurrencyCode: "HUF"},
			{EmployeeId: employeeId(1), FromDate: at(8, 9), ToDate: at(8, 10), TotalPrice: 7000, CurrencyCode: "HUF"},
		}

		overview := buildOverview(in)
		overview.hideRevenue()

		assert.Zero(t, overview.Current.Revenue)
		assert.Zero(t, overview.Previous.Revenue)
		assert.Zero(t, overview.Days[0].Revenue)
		assert.Zero(t, overview.Team[0].Revenue)
		assert.Equal(t, 1, overview.Current.Bookings)
	})
}

func TestGroupTimeOff(t *testing.T) {
	employees := []domain.DashboardEmployee{
		{Id: 1, FirstName: "Anna", LastName: "Varga"},
		{Id: 2, FirstName: "Márk", LastName: "Tóth"},
	}
	allDay := func(employee int, reason string, day int) domain.DashboardBlockedTime {
		d := date(day)
		return domain.DashboardBlockedTime{EmployeeId: employee, Reason: reason, IsAllDay: true, BlockedDay: &d}
	}

	t.Run("Merges consecutive days and skips closed days in between", func(t *testing.T) {
		// Friday 18 and Saturday 19, closed Sunday, then Monday 21
		entries := groupTimeOff([]domain.DashboardBlockedTime{
			allDay(1, "Holiday", 21),
			allDay(1, "Holiday", 18),
			allDay(1, "Holiday", 19),
		}, employees, weekdayHours(), budapest)

		assert.Len(t, entries, 1)
		assert.Equal(t, date(18), entries[0].Start)
		assert.Equal(t, date(21), entries[0].End)
		assert.Equal(t, 3, entries[0].Days)
		assert.Equal(t, "Anna", entries[0].FirstName)
	})

	t.Run("Keeps separate reasons, people and gaps apart", func(t *testing.T) {
		entries := groupTimeOff([]domain.DashboardBlockedTime{
			allDay(1, "Holiday", 15),
			allDay(1, "Training", 16),
			allDay(2, "Holiday", 16),
			allDay(1, "Holiday", 18),
		}, employees, weekdayHours(), budapest)

		assert.Len(t, entries, 4)
		assert.Equal(t, date(15), entries[0].Start)
		assert.Equal(t, date(18), entries[3].Start)
	})

	t.Run("Ignores partial days and unknown employees", func(t *testing.T) {
		from, to := at(15, 9), at(15, 11)
		entries := groupTimeOff([]domain.DashboardBlockedTime{
			{EmployeeId: 1, Reason: "Dentist", FromDate: &from, ToDate: &to},
			allDay(9, "Holiday", 15),
		}, employees, weekdayHours(), budapest)

		assert.Empty(t, entries)
	})
}

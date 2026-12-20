package booking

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

func name(s string) *string {
	return &s
}

// Monday 14 to Sunday 20 December is the current week, the 7 days before
// it the previous one
func weekInput() statisticsInput {
	return statisticsInput{
		tz:            budapest,
		prevStart:     date(7),
		start:         date(14),
		end:           date(21),
		today:         date(20),
		currencyCode:  "HUF",
		businessHours: weekdayHours(),
		employees: []domain.Employee{
			{Id: 2, Role: types.EmployeeRoleStaff, FirstName: name("Lili"), LastName: name("Nagy")},
			{Id: 1, Role: types.EmployeeRoleOwner, FirstName: name("Dóra"), LastName: name("Kiss")},
		},
	}
}

func TestBuildStatistics(t *testing.T) {
	t.Run("Splits the periods and counts each kind of booking", func(t *testing.T) {
		in := weekInput()
		in.bookings = []domain.BookingForStatistics{
			{EmployeeId: employeeId(1), FromDate: at(14, 9), ToDate: at(14, 10), TotalPrice: 10000, CurrencyCode: "HUF", Bookings: 1},
			{EmployeeId: employeeId(2), FromDate: at(15, 9), ToDate: at(15, 11), TotalPrice: 20000, CurrencyCode: "HUF", Bookings: 1, NoShows: 1},
			{EmployeeId: employeeId(2), FromDate: at(15, 12), ToDate: at(15, 13), TotalPrice: 5000, CurrencyCode: "HUF", Cancellations: 1},
			{EmployeeId: employeeId(1), FromDate: at(8, 9), ToDate: at(8, 10), TotalPrice: 7000, CurrencyCode: "HUF", Bookings: 1},
		}
		in.firstVisits = []time.Time{at(14, 9), at(8, 9), at(9, 9)}

		stats := buildStatistics(in)

		assert.Len(t, stats.Days, 7)
		// the owner is listed first
		assert.Equal(t, "Dóra", *stats.Team[0].FirstName)
		assert.Equal(t, date(14), stats.Days[0].Date)

		assert.Equal(t, 2, stats.Current.Bookings)
		assert.Equal(t, 1, stats.Current.NoShows)
		assert.Equal(t, 1, stats.Current.Cancellations)
		assert.Equal(t, 1, stats.Current.NewCustomers)
		// the no-show brings no money in
		assert.Equal(t, 10000.0, stats.Current.Revenue)
		// but it still held two hours of Lili's time
		assert.Equal(t, 180, stats.Current.BookedMinutes)

		assert.Equal(t, 1, stats.Previous.Bookings)
		assert.Equal(t, 2, stats.Previous.NewCustomers)
		assert.Equal(t, 7000.0, stats.Previous.Revenue)

		lili := stats.Team[1]
		assert.Equal(t, 1, lili.Bookings)
		assert.Equal(t, 1, lili.NoShows)
		assert.Equal(t, 0.0, lili.Revenue)
		assert.Equal(t, 120, lili.BookedMinutes)
	})

	t.Run("Working hours follow business hours", func(t *testing.T) {
		stats := buildStatistics(weekInput())

		// six open days of eight hours each, Sunday the 20th is closed
		assert.Equal(t, 6*8*60, stats.Team[0].CapacityMinutes)
		assert.Equal(t, 2*6*8*60, stats.Current.CapacityMinutes)
		assert.True(t, stats.Days[0].Open)
		assert.False(t, stats.Days[6].Open)
	})

	t.Run("Time off reduces working hours", func(t *testing.T) {
		in := weekInput()
		day := date(16)
		from, to := at(17, 13), at(17, 18)
		in.blockedTimes = map[int][]domain.BlockedTimes{
			2: {
				{IsAllDay: true, BlockedDay: &day},
				// only the four hours until closing count
				{FromDate: &from, ToDate: &to},
			},
		}

		stats := buildStatistics(in)

		assert.Equal(t, 6*8*60-8*60-4*60, stats.Team[1].CapacityMinutes)
		assert.Equal(t, 6*8*60, stats.Team[0].CapacityMinutes)
	})

	t.Run("Away today only on an open day off", func(t *testing.T) {
		in := weekInput()
		in.today = date(19)
		day := date(19)
		in.blockedTimes = map[int][]domain.BlockedTimes{
			1: {{IsAllDay: true, BlockedDay: &day}},
		}

		stats := buildStatistics(in)

		assert.True(t, stats.Team[0].AwayToday)
		assert.False(t, stats.Team[1].AwayToday)
	})

	t.Run("Other currencies stay out of revenue", func(t *testing.T) {
		in := weekInput()
		in.bookings = []domain.BookingForStatistics{
			{EmployeeId: employeeId(1), FromDate: at(14, 9), ToDate: at(14, 10), TotalPrice: 40, CurrencyCode: "EUR", Bookings: 1},
		}

		stats := buildStatistics(in)

		assert.Equal(t, 1, stats.Current.Bookings)
		assert.Equal(t, 0.0, stats.Current.Revenue)
	})

	t.Run("Group bookings count each participant", func(t *testing.T) {
		in := weekInput()
		in.bookings = []domain.BookingForStatistics{
			// five joined, one cancelled and one did not show up
			{EmployeeId: employeeId(1), FromDate: at(14, 9), ToDate: at(14, 10), TotalPrice: 12000, CurrencyCode: "HUF", Bookings: 4, Cancellations: 1, NoShows: 1},
			// the whole class was cancelled
			{EmployeeId: employeeId(1), FromDate: at(15, 9), ToDate: at(15, 10), TotalPrice: 0, CurrencyCode: "HUF", Cancellations: 3},
		}

		stats := buildStatistics(in)

		assert.Equal(t, 4, stats.Current.Bookings)
		assert.Equal(t, 1, stats.Current.NoShows)
		assert.Equal(t, 4, stats.Current.Cancellations)
		assert.Equal(t, 12000.0, stats.Current.Revenue)
		// the class takes Dóra's hour once and the cancelled one not at all
		assert.Equal(t, 60, stats.Current.BookedMinutes)
		assert.Equal(t, 4, stats.Team[0].Bookings)
		assert.Equal(t, 60, stats.Team[0].BookedMinutes)
	})
}

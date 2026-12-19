package blockedtime

import (
	"testing"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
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

func date(day int) time.Time {
	return time.Date(2026, time.December, day, 0, 0, 0, 0, budapest)
}

func TestGroupTimeOff(t *testing.T) {
	name := func(s string) *string { return &s }
	employees := []domain.Employee{
		{Id: 1, FirstName: name("Anna"), LastName: name("Varga")},
		{Id: 2, FirstName: name("Márk"), LastName: name("Tóth")},
	}
	// all-day blocks come back from the database as plain UTC dates
	allDay := func(employee int, reason string, day int) domain.DayOff {
		return domain.DayOff{EmployeeId: employee, Reason: reason, Day: time.Date(2026, time.December, day, 0, 0, 0, 0, time.UTC)}
	}

	t.Run("Merges consecutive days and skips closed days in between", func(t *testing.T) {
		// Friday 18 and Saturday 19, closed Sunday, then Monday 21
		entries := groupTimeOff([]domain.DayOff{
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
		entries := groupTimeOff([]domain.DayOff{
			allDay(1, "Holiday", 15),
			allDay(1, "Training", 16),
			allDay(2, "Holiday", 16),
			allDay(1, "Holiday", 18),
		}, employees, weekdayHours(), budapest)

		assert.Len(t, entries, 4)
		assert.Equal(t, date(15), entries[0].Start)
		assert.Equal(t, date(18), entries[3].Start)
	})

	t.Run("Ignores inactive employees", func(t *testing.T) {
		entries := groupTimeOff([]domain.DayOff{
			allDay(9, "Holiday", 15),
		}, employees, weekdayHours(), budapest)

		assert.Empty(t, entries)
	})
}

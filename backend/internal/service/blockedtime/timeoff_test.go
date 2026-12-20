package blockedtime

import (
	"testing"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/stretchr/testify/assert"
)

func TestToTimeOff(t *testing.T) {
	budapest, _ := time.LoadLocation("Europe/Budapest")
	name := func(s string) *string { return &s }
	employees := []domain.Employee{
		{Id: 1, FirstName: name("Anna"), LastName: name("Varga")},
		{Id: 2, FirstName: name("Márk"), LastName: name("Tóth")},
	}
	// all-day blocks come back from the database as plain UTC dates
	allDay := func(employee int, reason string, day int) domain.DayOff {
		return domain.DayOff{EmployeeId: employee, Reason: reason, Day: time.Date(2026, time.December, day, 0, 0, 0, 0, time.UTC)}
	}

	t.Run("Keeps every day as its own entry", func(t *testing.T) {
		entries := toTimeOff([]domain.DayOff{
			allDay(1, "Holiday", 18),
			allDay(1, "Holiday", 19),
			allDay(2, "Training", 19),
		}, employees, budapest)

		assert.Len(t, entries, 3)
		assert.Equal(t, time.Date(2026, time.December, 18, 0, 0, 0, 0, budapest), entries[0].Day)
		assert.Equal(t, "Anna", *entries[0].FirstName)
		assert.Equal(t, "Training", entries[2].Reason)
	})

	t.Run("Ignores inactive employees", func(t *testing.T) {
		entries := toTimeOff([]domain.DayOff{allDay(9, "Holiday", 15)}, employees, budapest)

		assert.Empty(t, entries)
	})
}

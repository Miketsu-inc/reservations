package merchant

import (
	"testing"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/stretchr/testify/assert"
)

func TestValidateBusinessHours(t *testing.T) {
	slot := func(start, end string) domain.TimeSlot {
		return domain.TimeSlot{StartTime: ctBH(start), EndTime: ctBH(end)}
	}

	t.Run("Non overlapping slots", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("13:00", "17:00"), slot("08:00", "12:00")},
			2: {slot("08:00", "12:00"), slot("12:00", "16:00")},
			3: {},
		})
		assert.NoError(t, err)
	})

	t.Run("Overlapping slots", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("13:00", "17:00"), slot("08:00", "13:30")},
		})
		assert.ErrorIs(t, err, ErrOverlappingBusinessHours)
	})

	t.Run("Identical slots", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("08:00", "12:00"), slot("08:00", "12:00")},
		})
		assert.ErrorIs(t, err, ErrOverlappingBusinessHours)
	})

	t.Run("Same slots on different days", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("08:00", "12:00")},
			2: {slot("08:00", "12:00")},
		})
		assert.NoError(t, err)
	})

	t.Run("Ends at midnight", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("18:00", "00:00"), slot("08:00", "12:00")},
		})
		assert.NoError(t, err)
	})

	t.Run("Overlapping slot ending at midnight", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("20:00", "00:00"), slot("18:00", "22:00")},
		})
		assert.ErrorIs(t, err, ErrOverlappingBusinessHours)
	})

	t.Run("Starts at midnight", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("00:00", "00:00")},
		})
		assert.NoError(t, err)
	})

	t.Run("End before start", func(t *testing.T) {
		err := validateBusinessHours(domain.BusinessHours{
			1: {slot("12:00", "08:00")},
		})
		assert.ErrorIs(t, err, ErrInvalidBusinessHoursRange)
	})
}

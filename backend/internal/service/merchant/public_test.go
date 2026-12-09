package merchant

import (
	"testing"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/stretchr/testify/assert"
)

func TestCalculateBusinessStatus(t *testing.T) {
	tz, _ := time.LoadLocation("Europe/Budapest")

	// 2025-07-01 is a Tuesday
	businessHours := domain.BusinessHours{
		2: {{StartTime: ctBH("18:00"), EndTime: ctBH("00:00")}},
	}

	t.Run("Open until midnight", func(t *testing.T) {
		status := CalculateBusinessStatus(businessHours, ct(2025, time.July, 1, "23:59", tz))

		assert.True(t, status.IsOpen)
		if assert.NotNil(t, status.CloseTime) {
			assert.Equal(t, "00:00", *status.CloseTime)
		}
	})

	t.Run("Closed before opening", func(t *testing.T) {
		status := CalculateBusinessStatus(businessHours, ct(2025, time.July, 1, "17:00", tz))

		assert.False(t, status.IsOpen)
	})
}

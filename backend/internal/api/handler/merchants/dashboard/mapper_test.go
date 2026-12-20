package dashboard

import (
	"testing"

	bookingServ "github.com/miketsu-inc/reservations/backend/internal/service/booking"
	"github.com/stretchr/testify/assert"
)

func TestMapToOverviewResp(t *testing.T) {
	stats := bookingServ.Statistics{
		Current:  bookingServ.StatisticsTotals{Bookings: 2, Revenue: 10000},
		Previous: bookingServ.StatisticsTotals{Revenue: 7000},
		Days:     []bookingServ.StatisticsDay{{StatisticsTotals: bookingServ.StatisticsTotals{Revenue: 10000}}},
		Team:     []bookingServ.MemberStatistics{{Id: 1, Revenue: 10000}},
	}

	t.Run("Leaves revenue out when it may not be shown", func(t *testing.T) {
		resp := mapToOverviewResp(stats)

		assert.Nil(t, resp.Current.Revenue)
		assert.Nil(t, resp.Previous.Revenue)
		assert.Nil(t, resp.Days[0].Revenue)
		assert.Nil(t, resp.Team[0].Revenue)
		assert.Equal(t, 2, resp.Current.Bookings)
	})

	t.Run("Includes revenue when it may be shown", func(t *testing.T) {
		stats.ShowRevenue = true
		resp := mapToOverviewResp(stats)

		assert.Equal(t, 10000.0, *resp.Current.Revenue)
		assert.Equal(t, 7000.0, *resp.Previous.Revenue)
		assert.Equal(t, 10000.0, *resp.Days[0].Revenue)
		assert.Equal(t, 10000.0, *resp.Team[0].Revenue)
	})
}

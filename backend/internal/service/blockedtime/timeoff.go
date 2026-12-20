package blockedtime

import (
	"context"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/actor"
	"github.com/miketsu-inc/reservations/backend/internal/domain"
	"github.com/miketsu-inc/reservations/backend/pkg/timeutil"
)

const timeOffWindowDays = 30

type TimeOff struct {
	EmployeeId int
	FirstName  string
	LastName   string
	Reason     string
	// local date
	Day time.Time
}

// GetUpcomingTimeOff lists active members' all-day blocked times for the next month.
func (s *Service) GetUpcomingTimeOff(ctx context.Context) ([]TimeOff, error) {
	actor := actor.MustGetFromContext(ctx)
	tz := actor.Timezone

	today := timeutil.StartOfDay(time.Now(), tz)
	last := today.AddDate(0, 0, timeOffWindowDays-1)

	employees, err := s.teamRepo.GetActiveEmployees(ctx, actor.MerchantId)
	if err != nil {
		return nil, err
	}

	dates := timeutil.NewDateRange(today, last, tz)
	daysOff, err := s.blockedTimeRepo.GetDaysOff(ctx, actor.MerchantId, dates.StartDay, dates.EndDay)
	if err != nil {
		return nil, err
	}

	return toTimeOff(daysOff, employees, tz), nil
}

// toTimeOff names each day off, leaving out members who are no longer active
func toTimeOff(daysOff []domain.DayOff, employees []domain.Employee, tz *time.Location) []TimeOff {
	active := make(map[int]domain.Employee, len(employees))
	for _, employee := range employees {
		active[employee.Id] = employee
	}

	entries := []TimeOff{}
	for _, off := range daysOff {
		employee, ok := active[off.EmployeeId]
		if !ok {
			continue
		}

		entries = append(entries, TimeOff{
			EmployeeId: off.EmployeeId,
			FirstName:  valueOrEmpty(employee.FirstName),
			LastName:   valueOrEmpty(employee.LastName),
			Reason:     off.Reason,
			// all-day blocks are stored as plain dates
			Day: time.Date(off.Day.Year(), off.Day.Month(), off.Day.Day(), 0, 0, 0, 0, tz),
		})
	}

	return entries
}

func valueOrEmpty(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

package blockedtime

import (
	"context"
	"sort"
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
	// first and last day off, both local dates
	Start time.Time
	End   time.Time
	Days  int
}

// GetUpcomingTimeOff lists active members' full days off for the next month.
// Consecutive days with the same reason are merged into one entry, also
// across days the business is closed.
func (s *Service) GetUpcomingTimeOff(ctx context.Context) ([]TimeOff, error) {
	actor := actor.MustGetFromContext(ctx)
	tz := actor.Timezone

	today := timeutil.StartOfDay(time.Now(), tz)
	last := today.AddDate(0, 0, timeOffWindowDays-1)

	location, err := s.locationRepo.GetDefaultLocation(ctx, actor.MerchantId)
	if err != nil {
		return nil, err
	}

	businessHours, err := s.merchantRepo.GetBusinessHours(ctx, actor.MerchantId, location.Id)
	if err != nil {
		return nil, err
	}

	employees, err := s.teamRepo.GetActiveEmployees(ctx, actor.MerchantId)
	if err != nil {
		return nil, err
	}

	dates := timeutil.NewDateRange(today, last, tz)
	daysOff, err := s.blockedTimeRepo.GetDaysOff(ctx, actor.MerchantId, dates.StartDay, dates.EndDay)
	if err != nil {
		return nil, err
	}

	return groupTimeOff(daysOff, employees, businessHours, tz), nil
}

func groupTimeOff(daysOff []domain.DayOff, employees []domain.Employee,
	businessHours domain.BusinessHours, tz *time.Location) []TimeOff {

	active := make(map[int]domain.Employee, len(employees))
	for _, employee := range employees {
		active[employee.Id] = employee
	}

	type dayOff struct {
		employeeId int
		reason     string
		date       time.Time
	}

	local := make([]dayOff, 0, len(daysOff))
	for _, off := range daysOff {
		if _, ok := active[off.EmployeeId]; !ok {
			continue
		}
		// all-day blocks are stored as plain dates
		date := time.Date(off.Day.Year(), off.Day.Month(), off.Day.Day(), 0, 0, 0, 0, tz)
		local = append(local, dayOff{employeeId: off.EmployeeId, reason: off.Reason, date: date})
	}

	sort.Slice(local, func(i, j int) bool {
		a, b := local[i], local[j]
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
			if businessHours.OpenMinutes(d) > 0 {
				return false
			}
		}
		return true
	}

	entries := []TimeOff{}
	for _, off := range local {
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

		employee := active[off.employeeId]
		entries = append(entries, TimeOff{
			EmployeeId: off.employeeId,
			FirstName:  valueOrEmpty(employee.FirstName),
			LastName:   valueOrEmpty(employee.LastName),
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

func valueOrEmpty(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

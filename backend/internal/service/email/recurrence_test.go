package email

import (
	"testing"
	"time"

	"github.com/miketsu-inc/reservations/backend/emails"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/teambition/rrule-go"
	"golang.org/x/text/language"
)

func TestFormatRecurrence(t *testing.T) {
	_, localesFs := emails.TemplateFS()
	s := &Service{bundle: newBundle(localesFs)}

	loc, err := time.LoadLocation("Europe/Budapest")
	require.NoError(t, err)

	// a Monday
	monday := time.Date(2026, 3, 2, 10, 0, 0, 0, loc)
	until := time.Date(2026, 6, 30, 10, 0, 0, 0, loc)

	tests := []struct {
		name string
		opts rrule.ROption
		en   string
		hu   string
	}{
		{
			"daily",
			rrule.ROption{Freq: rrule.DAILY, Interval: 1, Dtstart: monday},
			"Every day", "Naponta",
		},
		{
			"every few days",
			rrule.ROption{Freq: rrule.DAILY, Interval: 3, Dtstart: monday},
			"Every 3 days", "3 naponta",
		},
		{
			"every few days on weekdays",
			rrule.ROption{Freq: rrule.DAILY, Interval: 2, Dtstart: monday, Byweekday: []rrule.Weekday{rrule.MO, rrule.FR}},
			"Every 2 days · Monday, Friday", "2 naponta · hétfő, péntek",
		},
		{
			"weekly on the start day",
			rrule.ROption{Freq: rrule.WEEKLY, Interval: 1, Dtstart: monday},
			"Every week · Monday", "Hetente · hétfő",
		},
		{
			"weekly on sunday",
			rrule.ROption{Freq: rrule.WEEKLY, Interval: 1, Dtstart: monday.AddDate(0, 0, 6)},
			"Every week · Sunday", "Hetente · vasárnap",
		},
		{
			"weekly on several days, out of order",
			rrule.ROption{Freq: rrule.WEEKLY, Interval: 1, Dtstart: monday, Byweekday: []rrule.Weekday{rrule.FR, rrule.MO, rrule.WE}},
			"Every week · Monday, Wednesday, Friday", "Hetente · hétfő, szerda, péntek",
		},
		{
			"every few weeks",
			rrule.ROption{Freq: rrule.WEEKLY, Interval: 2, Dtstart: monday, Byweekday: []rrule.Weekday{rrule.TU, rrule.TH}},
			"Every 2 weeks · Tuesday, Thursday", "2 hetente · kedd, csütörtök",
		},
		{
			"monthly",
			rrule.ROption{Freq: rrule.MONTHLY, Interval: 1, Dtstart: time.Date(2026, 3, 15, 10, 0, 0, 0, loc)},
			"Every month · day 15", "Havonta · 15. nap",
		},
		{
			"every few months",
			rrule.ROption{Freq: rrule.MONTHLY, Interval: 2, Dtstart: time.Date(2026, 3, 3, 10, 0, 0, 0, loc)},
			"Every 2 months · day 3", "2 havonta · 3. nap",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tt.opts.Until = until

			rule, err := rrule.NewRRule(tt.opts)
			require.NoError(t, err)

			// the series stores the rule as a string
			parsed, err := rrule.StrToRRule(rule.String())
			require.NoError(t, err)

			assert.Equal(t, tt.en, s.FormatRecurrence(language.English, parsed))
			assert.Equal(t, tt.hu, s.FormatRecurrence(language.Hungarian, parsed))
		})
	}
}

package email

import (
	"slices"
	"strings"

	"github.com/nicksnyder/go-i18n/v2/i18n"
	"github.com/teambition/rrule-go"
	"golang.org/x/text/language"
)

var recurrenceMessageIds = map[rrule.Frequency]string{
	rrule.DAILY:   "Recurrence.daily",
	rrule.WEEKLY:  "Recurrence.weekly",
	rrule.MONTHLY: "Recurrence.monthly",
}

// FormatRecurrence describes how often a recurring booking repeats as a label,
// e.g. "Every 2 weeks · Tuesday, Thursday", without the time of day.
func (s *Service) FormatRecurrence(lang language.Tag, rule *rrule.RRule) string {
	opts := rule.OrigOptions
	start := rule.GetDTStart()
	interval := max(opts.Interval, 1)

	localizer := i18n.NewLocalizer(s.bundle, lang.String())

	messageId, ok := recurrenceMessageIds[opts.Freq]
	if !ok {
		messageId = recurrenceMessageIds[rrule.WEEKLY]
	}

	label := localizer.MustLocalize(&i18n.LocalizeConfig{
		MessageID:    messageId,
		PluralCount:  interval,
		TemplateData: map[string]any{"Count": interval},
	})

	var details string

	if opts.Freq == rrule.MONTHLY {
		details = localizer.MustLocalize(&i18n.LocalizeConfig{
			MessageID:    "Recurrence.month_day",
			TemplateData: map[string]any{"Day": start.Day()},
		})
	} else {
		// rrule counts weekdays from Monday, CLDR from Sunday
		var weekdays []int
		for _, wd := range opts.Byweekday {
			weekdays = append(weekdays, wd.Day())
		}
		// a weekly rule without days repeats on the first booking's day
		if len(weekdays) == 0 && opts.Freq == rrule.WEEKLY {
			weekdays = append(weekdays, (int(start.Weekday())+6)%7)
		}
		slices.Sort(weekdays)
		weekdays = slices.Compact(weekdays)

		names := dateLocale(lang).WeekdaysWide()
		days := make([]string, len(weekdays))
		for i, d := range weekdays {
			days[i] = names[(d+1)%7]
		}

		details = strings.Join(days, ", ")
	}

	if details == "" {
		return label
	}

	return label + " · " + details
}

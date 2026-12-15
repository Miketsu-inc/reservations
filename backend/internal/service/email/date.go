package email

import (
	"fmt"
	"time"

	"golang.org/x/text/language"
)

var huMonths = [...]string{
	"január", "február", "március", "április", "május", "június",
	"július", "augusztus", "szeptember", "október", "november", "december",
}

var huWeekdays = [...]string{
	"vasárnap", "hétfő", "kedd", "szerda", "csütörtök", "péntek", "szombat",
}

// FormatDate formats a booking date the way the app's Intl.DateTimeFormat does
// with weekday, month and day: "Tuesday, March 3" or "március 3., kedd".
func FormatDate(lang language.Tag, t time.Time) string {
	if base, _ := lang.Base(); base.String() == "hu" {
		return fmt.Sprintf("%s %d., %s", huMonths[t.Month()-1], t.Day(), huWeekdays[t.Weekday()])
	}

	return t.Format("Monday, January 2")
}

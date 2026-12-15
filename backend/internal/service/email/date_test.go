package email

import (
	"testing"
	"time"

	"golang.org/x/text/language"
)

func TestFormatDate(t *testing.T) {
	d := time.Date(2026, time.March, 3, 14, 30, 0, 0, time.UTC)
	cases := map[language.Tag]string{
		language.English:   "Tuesday, March 3, 2026",
		language.Hungarian: "2026. március 3., kedd",
	}
	for lang, want := range cases {
		if got := FormatDate(lang, d); got != want {
			t.Errorf("FormatDate(%s) = %q, want %q", lang, got, want)
		}
	}
}

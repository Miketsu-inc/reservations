package email

import (
	"time"

	"github.com/go-playground/locales"
	"github.com/go-playground/locales/en"
	"github.com/go-playground/locales/hu"
	"golang.org/x/text/language"
)

// CLDR locale data for each supported email language.
var dateLocales = map[string]locales.Translator{
	"en": en.New(),
	"hu": hu.New(),
}

// FormatDate formats a date in the language's full CLDR form,
// e.g. "Tuesday, March 3, 2026" or "2026. március 3., kedd".
func FormatDate(lang language.Tag, t time.Time) string {
	base, _ := lang.Base()

	locale, ok := dateLocales[base.String()]
	if !ok {
		locale = dateLocales["en"]
	}

	return locale.FmtDateFull(t)
}

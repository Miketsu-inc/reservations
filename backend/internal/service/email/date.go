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
	return dateLocale(lang).FmtDateFull(t)
}

// FormatDateLong formats a date without the weekday, e.g. "March 3, 2026" or
// "2026. március 3.".
func FormatDateLong(lang language.Tag, t time.Time) string {
	return dateLocale(lang).FmtDateLong(t)
}

func dateLocale(lang language.Tag) locales.Translator {
	base, _ := lang.Base()

	locale, ok := dateLocales[base.String()]
	if !ok {
		return dateLocales["en"]
	}

	return locale
}

package email

import (
	"strings"
	"unicode/utf8"
)

// FormatShortName matches formatShortName in the frontend, e.g. "Anna K.", so a
// customer sees the same name in emails as in the app.
func FormatShortName(firstName, lastName *string) string {
	var name string
	if firstName != nil {
		name = *firstName
	}

	if lastName != nil && *lastName != "" {
		initial, _ := utf8.DecodeRuneInString(*lastName)
		name += " " + string(initial) + "."
	}

	return strings.TrimSpace(name)
}

package email

import (
	"strings"
	"unicode/utf8"
)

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

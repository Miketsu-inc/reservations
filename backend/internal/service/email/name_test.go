package email

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestFormatShortName(t *testing.T) {
	str := func(s string) *string { return &s }

	tests := []struct {
		name      string
		firstName *string
		lastName  *string
		want      string
	}{
		{"first and last name", str("Anna"), str("Kovács"), "Anna K."},
		{"multi-byte last initial", str("Péter"), str("Ádám"), "Péter Á."},
		{"no last name", str("Anna"), nil, "Anna"},
		{"empty last name", str("Anna"), str(""), "Anna"},
		{"no first name", nil, str("Kovács"), "K."},
		{"no name", nil, nil, ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, FormatShortName(tt.firstName, tt.lastName))
		})
	}
}

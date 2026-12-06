package currencyx

import (
	"testing"

	"github.com/bojanz/currency"
)

func TestHasValidPrecision(t *testing.T) {
	tests := []struct {
		number   string
		currency string
		want     bool
	}{
		{"5000", "HUF", true},
		{"5000.00", "HUF", true},
		{"12.5", "HUF", false},
		{"12.5", "EUR", true},
		{"12.99", "USD", true},
		{"12.999", "GBP", false},
		{"10", "JPY", false},
	}

	for _, tt := range tests {
		t.Run(tt.number+" "+tt.currency, func(t *testing.T) {
			amount, err := currency.NewAmount(tt.number, tt.currency)
			if err != nil {
				t.Fatal(err)
			}

			if got := HasValidPrecision(amount); got != tt.want {
				t.Errorf("HasValidPrecision(%s %s) = %v, want %v", tt.number, tt.currency, got, tt.want)
			}
		})
	}
}

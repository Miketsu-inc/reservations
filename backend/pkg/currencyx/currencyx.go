package currencyx

import (
	"encoding/json"
	"fmt"
	"slices"
	"strconv"
	"strings"

	"github.com/bojanz/currency"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/miketsu-inc/reservations/backend/pkg/assert"
	curr "golang.org/x/text/currency"
	"golang.org/x/text/language"
)

type currencyRule struct {
	locale string
	digits uint8
}

var currencies = map[string]currencyRule{
	"HUF": {locale: "hu", digits: 0},
	"EUR": {locale: "en", digits: 2},
	"USD": {locale: "en", digits: 2},
	"GBP": {locale: "en", digits: 2},
}

var formatters = make(map[string]*currency.Formatter)

func init() {
	for currencyCode, rule := range currencies {
		formatter := currency.NewFormatter(currency.NewLocale(rule.locale))
		formatter.MaxDigits = rule.digits
		formatters[currencyCode] = formatter
	}
}

func Format(amount currency.Amount) (string, error) {
	formatter, ok := formatters[amount.CurrencyCode()]
	if !ok {
		return "", fmt.Errorf("currencyx: not supported currency code %s", amount.CurrencyCode())
	}

	return formatter.Format(amount), nil
}

// for amounts that were summed up as floats, like statistics
func NewFormattedPrice(value float64, currencyCode string) (FormattedPrice, error) {
	amount, err := currency.NewAmount(strconv.FormatFloat(value, 'f', -1, 64), currencyCode)
	if err != nil {
		return FormattedPrice{}, err
	}

	return Price{Amount: amount}.ToFormatted(), nil
}

type Currency struct {
	Code string
	// smallest price increment, like "0.01"
	Step string
}

func Supported() []Currency {
	supported := make([]Currency, 0, len(currencies))
	for code, rule := range currencies {
		step := "1"
		if rule.digits > 0 {
			step = "0." + strings.Repeat("0", int(rule.digits)-1) + "1"
		}
		supported = append(supported, Currency{Code: code, Step: step})
	}

	slices.SortFunc(supported, func(a, b Currency) int { return strings.Compare(a.Code, b.Code) })

	return supported
}

func IsSupported(currencyCode string) bool {
	_, ok := currencies[currencyCode]
	return ok
}

func Round(amount currency.Amount) currency.Amount {
	rule, ok := currencies[amount.CurrencyCode()]
	assert.True(ok, "Rounding for this currency code is not defined", amount.CurrencyCode())

	return amount.RoundTo(rule.digits, currency.RoundHalfUp)
}

func HasValidPrecision(amount currency.Amount) bool {
	return IsSupported(amount.CurrencyCode()) && Round(amount).Equal(amount)
}

// finds the most likely currency based on the user's language
// falls back on HUF if currency is not supported
func FindBest(lang language.Tag) string {
	currencyUnit, _ := curr.FromTag(lang)
	currency := currencyUnit.String()

	if !IsSupported(currency) {
		currency = "HUF"
	}

	return currency
}

type Price struct {
	currency.Amount
	scanState *priceScanState
}

type FormattedPrice struct {
	currency.Amount
}

// Used for assembling the currency (Price struct)
type priceScanState struct {
	numStr string
	parent *Price
}

func (f FormattedPrice) MarshalJSON() ([]byte, error) {
	curr, err := Format(f.Amount)
	if err != nil {
		return []byte{}, err
	}
	return json.Marshal(curr)
}

func (p Price) ToFormatted() FormattedPrice {
	return FormattedPrice{Amount: p.Amount}
}

func FormatPrice(price *Price) *FormattedPrice {
	if price == nil {
		return nil
	}

	fp := price.ToFormatted()
	return &fp
}

// ScanText implements pgtype.TextScanner.
// This is called automatically by pgx v5 when it finishes reading the currency code.
func (s *priceScanState) ScanText(v pgtype.Text) error {
	if !v.Valid || v.String == "" {
		return fmt.Errorf("price: empty currency code")
	}

	if s.numStr == "" {
		return fmt.Errorf("price: number scanned as empty")
	}

	a, err := currency.NewAmount(s.numStr, v.String)
	if err != nil {
		return fmt.Errorf("price: error constructing amount: %w", err)
	}

	// Update the parent Price struct and clear the state
	s.parent.Amount = a
	s.parent.scanState = nil
	return nil
}

// NumericValue implements pgtype.NumericValuer.
func (p Price) NumericValue() (pgtype.Numeric, error) {
	var n pgtype.Numeric
	err := n.Scan(p.Number())
	return n, err
}

// ScanNull implements pgtype.CompositeIndexScanner.
func (p *Price) ScanNull() error {
	*p = Price{}
	return nil
}

// ScanIndex implements pgtype.CompositeIndexScanner.
func (p *Price) ScanIndex(i int) any {
	if p.scanState == nil {
		p.scanState = &priceScanState{parent: p}
	}

	switch i {
	case 0:
		// Scan numeric directly into the state's string
		return &p.scanState.numStr
	case 1:
		// Return the state itself as the TextScanner
		return p.scanState
	default:
		panic(fmt.Sprintf("price scanIndex: unexpected index %d", i))
	}
}

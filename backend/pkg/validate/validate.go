package validate

import (
	"fmt"
	"html"
	"net/http"
	"reflect"
	"regexp"
	"slices"
	"strings"
	"unicode"

	"github.com/go-playground/validator/v10"
	"github.com/go-playground/validator/v10/non-standard/validators"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
	"github.com/miketsu-inc/reservations/backend/pkg/assert"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
	"golang.org/x/text/runes"
	"golang.org/x/text/transform"
	"golang.org/x/text/unicode/norm"
)

var validate = newValidator()

func newValidator() *validator.Validate {
	v := validator.New(validator.WithRequiredStructEnabled())

	err := v.RegisterValidation("notblank", validators.NotBlank)
	assert.Nil(err, "registering notblank validation failed")

	return v
}

var ErrValidation = &apperr.Error{Code: "validation_error", Message: "Validation failed"}

// Parse json from the request's body then validate the parsed struct and return nil or the first error
func ParseStruct(r *http.Request, data any) error {
	if err := httputil.ParseJSON(r, &data); err != nil {
		return NewError(fmt.Sprintf("Invalid request body: %s", err.Error()))
	}

	if err := validateStruct(data); err != nil {
		return NewError(err.Error())
	}

	return nil
}

// Validate a struct and return nil or the first error
func validateStruct(s any) error {
	err := validate.Struct(s)
	if err != nil {

		errors := err.(validator.ValidationErrors)
		for _, err := range errors {

			jsonTag, ok := getJsonTagForField(s, err.Field())
			assert.True(ok, fmt.Sprintf("%s field does not have a json tag", err.Field()), err.Error())

			return fmt.Errorf("'%s': %s", jsonTag, errorMessageForTag(s, err))
		}
	}

	return nil
}

func errorMessageForTag(s any, err validator.FieldError) string {
	switch err.Tag() {
	case "required", "notblank":
		return "This field is required"
	case "email":
		return "Invalid email"
	case "number":
		return "Must be a number"
	case "ascii":
		return "Cannot contain non-ASCII characters"
	case "min":
		return fmt.Sprintf("This field should be at least %s long", err.Param())
	case "max":
		return fmt.Sprintf("This field should be at most %s long", err.Param())
	case "nefield":
		if otherTag, ok := getJsonTagForField(s, err.Param()); ok {
			return fmt.Sprintf("Must be different from '%s'", otherTag)
		}
	}
	return err.Error()
}

func getJsonTagForField(s any, fieldName string) (string, bool) {
	t := reflect.TypeOf(s)

	// Dereference the pointer
	if t.Kind() == reflect.Pointer {
		t = t.Elem()
	}

	if t.Kind() != reflect.Struct {
		return "", false
	}

	sf, ok := t.FieldByName(fieldName)
	if !ok {
		return "", false
	}
	return sf.Tag.Lookup("json")
}

func MerchantNameToUrlName(s string) (string, error) {
	result, err := replaceAccents(s)
	if err != nil {
		return "", err
	}

	result, err = replaceSpecialCharsWithHyphen(result)
	if err != nil {
		return "", err
	}

	result = reduceHyphens(result)
	if len(result) < 4 || len(result) > 50 {
		return result, fmt.Errorf("urlName must be between 4 and 50 characters")
	}

	return strings.ToLower(result), nil
}

func replaceAccents(s string) (string, error) {
	t := transform.Chain(norm.NFD, runes.Remove(runes.In(unicode.Mn)), norm.NFC)
	result, _, err := transform.String(t, s)
	if err != nil {
		return "", err
	}

	return result, nil
}

func replaceSpecialCharsWithHyphen(s string) (string, error) {
	specialChars := []rune{
		'`', '~', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '=', '+', ' ',
		'[', ']', '{', '}', ';', ':', '"', '\'', '\\', '|', ',', '<', '.', '>', '/', '?',
	}

	Fn := runes.Map(func(r rune) rune {
		if slices.Contains(specialChars, r) || unicode.IsControl(r) || r > unicode.MaxASCII {
			return '-'
		}

		return r
	})

	result, _, err := transform.String(Fn, s)
	if err != nil {
		return "", err
	}

	return result, nil
}

func reduceHyphens(s string) string {
	// replace multiple hyphens with a single hyphen
	re := regexp.MustCompile(`-+`)
	reduced := re.ReplaceAllLiteralString(s, "-")

	// remove leading and trailing hyphens
	return strings.Trim(reduced, "-")
}

func SanitizeStruct[T any](s any) (T, error) {
	var data T

	sanitizedInterface, err := sanitize(s)
	if err != nil {
		return data, err
	}

	sanitizedData, ok := sanitizedInterface.(T)
	if !ok {
		return data, fmt.Errorf("unexpected error during handling data")
	}

	return sanitizedData, nil
}

func sanitize(s interface{}) (interface{}, error) {
	value := reflect.ValueOf(s)
	if value.Kind() != reflect.Struct {
		return nil, fmt.Errorf("input must be a string")
	}

	sanitizedData := reflect.New(value.Type()).Elem()

	for i := 0; i < value.NumField(); i++ {
		field := value.Field(i)
		sanitizedField := sanitizedData.Field(i)

		if field.Kind() == reflect.String {
			strValue := field.String()
			escapedValue := html.EscapeString(strValue)
			sanitizedField.SetString(escapedValue)
		} else {
			sanitizedField.Set(field)
		}
	}
	return sanitizedData.Interface(), nil
}

func NewError(message string) *apperr.APIError {
	return &apperr.APIError{
		Status:  http.StatusBadRequest,
		Err:     ErrValidation,
		Message: message,
	}
}

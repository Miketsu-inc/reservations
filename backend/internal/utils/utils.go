package utils

import (
	"reflect"
	"strings"
	"time"
	"unicode/utf8"
)

func StructToMap(data any) map[string]any {
	result := make(map[string]any)

	val := reflect.ValueOf(data)
	if val.Kind() == reflect.Pointer {
		val = val.Elem()
	}
	typ := val.Type()

	for i := 0; i < val.NumField(); i++ {
		field := typ.Field(i)
		if field.PkgPath != "" { // unexported field
			continue
		}
		result[field.Name] = val.Field(i).Interface()
	}

	return result
}

func CalculatePercentChange(previous int, current int) int {
	if previous == 0 {
		if current > 0 {
			return 100
		}
		return 0
	}
	return int(float64(current-previous) / float64(previous) * 100)
}

func TruncateToDay(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, t.Location())
}

// Repeats the given slice for the given times
func RepeatSlice[T any](s []T, times int) []T {
	if times <= 0 || len(s) == 0 {
		return s
	}

	n := len(s)
	result := make([]T, n*times)
	copy(result, s)

	for copied := n; copied < len(result); copied *= 2 {
		copy(result[copied:], result[:copied])
	}

	return result
}

// Repeats each element for given times
func RepeatEach[T any](s []T, times int) []T {
	if times <= 0 || len(s) == 0 {
		return s
	}

	n := len(s)
	result := make([]T, 0, n*times)
	for _, v := range s {
		for i := 0; i < times; i++ {
			result = append(result, v)
		}
	}

	return result
}

func PtrEqual[T comparable](a, b *T) bool {
	if a == nil || b == nil {
		return a == b // true only if both nil
	}
	return *a == *b
}

func MapPtr[T any](p *T, f func(T) T) *T {
	if p == nil {
		return nil
	}

	v := f(*p)
	return &v
}

func TruncateUTF8(value string, maxRunes int) string {
	if utf8.RuneCountInString(value) <= maxRunes {
		return value
	}

	runes := []rune(value)
	return strings.TrimSpace(string(runes[:maxRunes-1])) + "…"
}

func SliceToSet[T comparable](s []T) map[T]struct{} {
	set := make(map[T]struct{}, len(s))
	for _, v := range s {
		set[v] = struct{}{}
	}

	return set
}

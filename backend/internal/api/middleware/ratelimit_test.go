package middleware

import (
	"net/http/httptest"
	"testing"
)

func TestClientIP(t *testing.T) {
	tests := []struct {
		name           string
		forwardedFor   []string
		trustedProxies int
		want           string
	}{
		{"no proxy ignores the header", []string{"6.6.6.6"}, 0, "10.0.0.1"},
		{"one proxy takes the last entry", []string{"6.6.6.6, 1.2.3.4"}, 1, "1.2.3.4"},
		{"two proxies", []string{"6.6.6.6, 1.2.3.4, 10.0.0.2"}, 2, "1.2.3.4"},
		{"entries split across headers", []string{"6.6.6.6", "1.2.3.4"}, 1, "1.2.3.4"},
		{"missing header falls back to the connection", nil, 1, "10.0.0.1"},
		{"fewer entries than proxies", []string{"1.2.3.4"}, 2, "10.0.0.1"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := httptest.NewRequest("POST", "/", nil)
			r.RemoteAddr = "10.0.0.1:5000"
			for _, value := range tt.forwardedFor {
				r.Header.Add("X-Forwarded-For", value)
			}

			if got := clientIP(r, tt.trustedProxies); got != tt.want {
				t.Errorf("clientIP() = %q, want %q", got, tt.want)
			}
		})
	}
}

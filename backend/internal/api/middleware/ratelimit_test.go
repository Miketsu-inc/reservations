package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	chiMiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
)

func TestRateLimitByIP(t *testing.T) {
	tests := []struct {
		name        string
		first       string
		second      string
		wantLimited bool
	}{
		{"same ipv4", "1.2.3.4:1000", "1.2.3.4:2000", true},
		{"different ipv4", "1.2.3.4:1000", "1.2.3.5:1000", false},
		{"same ipv6 /64", "[2001:db8:0:1::1]:1000", "[2001:db8:0:1:ffff::2]:1000", true},
		{"different ipv6 /64", "[2001:db8:0:1::1]:1000", "[2001:db8:0:2::1]:1000", false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			m := &Manager{}
			ok := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {})
			handler := chiMiddleware.ClientIPFromRemoteAddr(httputil.Handle(m.RateLimitByIP(1, time.Minute)(ok)))

			for i, remoteAddr := range []string{tt.first, tt.second} {
				r := httptest.NewRequest("POST", "/", nil)
				r.RemoteAddr = remoteAddr
				w := httptest.NewRecorder()

				handler.ServeHTTP(w, r)

				limited := w.Code == http.StatusTooManyRequests
				if want := i == 1 && tt.wantLimited; limited != want {
					t.Errorf("request %d limited = %v, want %v", i+1, limited, want)
				}
			}
		})
	}
}

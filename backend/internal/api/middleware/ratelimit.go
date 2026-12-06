package middleware

import (
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/httprate"
	"github.com/miketsu-inc/reservations/backend/cmd/config"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/jwt"
	"github.com/miketsu-inc/reservations/backend/pkg/apperr"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
)

var ErrRateLimited = &apperr.Error{Code: "rate_limited", Message: "too many requests, please try again later"}

// Every use of the middleware has it's own limit, should be called after the authentication middleware
func (m *Manager) RateLimitByUser(requestLimit int, window time.Duration) func(next http.Handler) httputil.HandlerFunc {
	limiter := httprate.NewRateLimiter(requestLimit, window)

	return func(next http.Handler) httputil.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) error {
			userId := jwt.MustGetUserIDFromContext(r.Context())

			if limiter.OnLimit(w, r, userId.String()) {
				return &apperr.APIError{
					Status: http.StatusTooManyRequests,
					Err:    ErrRateLimited,
				}
			}

			next.ServeHTTP(w, r)

			return nil
		}
	}
}

// For endpoints used before logging in. Every use of the middleware has it's
// own limit.
func (m *Manager) RateLimitByIP(requestLimit int, window time.Duration) func(next http.Handler) httputil.HandlerFunc {
	limiter := httprate.NewRateLimiter(requestLimit, window)
	trustedProxies := config.LoadEnvVars().TRUSTED_PROXIES

	return func(next http.Handler) httputil.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) error {
			if limiter.OnLimit(w, r, clientIP(r, trustedProxies)) {
				return &apperr.APIError{
					Status: http.StatusTooManyRequests,
					Err:    ErrRateLimited,
				}
			}

			next.ServeHTTP(w, r)

			return nil
		}
	}
}

// Every proxy appends the address it got the request from to X-Forwarded-For,
// so only the last trustedProxies entries can be believed, anything before
// them could have been sent by the client
func clientIP(r *http.Request, trustedProxies int) string {
	if trustedProxies > 0 {
		var forwarded []string
		for _, header := range r.Header.Values("X-Forwarded-For") {
			for _, ip := range strings.Split(header, ",") {
				forwarded = append(forwarded, strings.TrimSpace(ip))
			}
		}

		if len(forwarded) >= trustedProxies {
			return forwarded[len(forwarded)-trustedProxies]
		}
	}

	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}

	return host
}

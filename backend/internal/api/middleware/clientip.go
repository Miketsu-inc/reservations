package middleware

import (
	"net/http"

	chiMiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/miketsu-inc/reservations/backend/cmd/config"
)

// Resolves the client IP for the rest of the request, read it with
// chiMiddleware.GetClientIP. X-Forwarded-For is only believed when the
// connection comes from one of the trusted proxies, so a client reaching the
// app directly can't fake its IP.
func (m *Manager) ClientIP() func(next http.Handler) http.Handler {
	trustedProxies := config.LoadEnvVars().TRUSTED_PROXY_CIDRS

	if len(trustedProxies) == 0 {
		return chiMiddleware.ClientIPFromRemoteAddr
	}

	return chiMiddleware.ClientIPFromXFF(trustedProxies...)
}

package middleware

import (
	"net/http"

	chiMiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/miketsu-inc/reservations/backend/cmd/config"
)

func (m *Manager) ClientIP() func(next http.Handler) http.Handler {
	trustedProxies := config.LoadEnvVars().TRUSTED_PROXY_CIDRS

	if len(trustedProxies) == 0 {
		return chiMiddleware.ClientIPFromRemoteAddr
	}

	return chiMiddleware.ClientIPFromXFF(trustedProxies...)
}

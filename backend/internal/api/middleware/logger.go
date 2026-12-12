package middleware

import (
	"log/slog"
	"net/http"

	chiMiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware/logger"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
)

// The ClientIP middleware has to run before it. The id is always generated
// here, a client supplied one could reuse another request's id.
func (m *Manager) RequestID(next http.Handler) httputil.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) error {
		id := uuid.NewString()

		l := logger.FromContext(r.Context()).With(
			slog.String("request_id", id),
			slog.String("client_ip", chiMiddleware.GetClientIP(r.Context())),
			slog.String("method", r.Method),
			slog.String("path", r.URL.Path),
		)

		ctx := logger.WithContext(r.Context(), l)
		w.Header().Set("X-Request-ID", id)
		next.ServeHTTP(w, r.WithContext(ctx))

		return nil
	}
}

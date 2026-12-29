package api

import (
	"io/fs"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/auth"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/currencies"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/favorites"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/integrations"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/invitations"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/media"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/blockedtimes"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/blockedtimetypes"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/bookings"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/customers"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/dashboard"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/locations"
	merchantReviews "github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/reviews"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/servicecategories"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/services"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/merchants/team"
	publicBookings "github.com/miketsu-inc/reservations/backend/internal/api/handler/public/bookings"
	publicMerchants "github.com/miketsu-inc/reservations/backend/internal/api/handler/public/merchants"
	publicReviews "github.com/miketsu-inc/reservations/backend/internal/api/handler/public/merchants/reviews"
	"github.com/miketsu-inc/reservations/backend/internal/api/handler/users"
	"github.com/miketsu-inc/reservations/backend/internal/api/merchantpage"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
	"github.com/miketsu-inc/reservations/frontend/apps/jabulani"
	"github.com/miketsu-inc/reservations/frontend/apps/tango"
)

type Handlers struct {
	Auth              *auth.Handler
	Currencies        *currencies.Handler
	Bookings          *bookings.Handler
	PublicMerchants   *publicMerchants.Handler
	PublicReviews     *publicReviews.Handler
	MerchantPage      *merchantpage.Handler
	PublicBookings    *publicBookings.Handler
	Merchants         *merchants.Handler
	BlockedTimes      *blockedtimes.Handler
	BlockedTimeTypes  *blockedtimetypes.Handler
	Customers         *customers.Handler
	Dashboard         *dashboard.Handler
	Favorites         *favorites.Handler
	Integrations      *integrations.Handler
	Invitations       *invitations.Handler
	Media             *media.Handler
	Users             *users.Handler
	Locations         *locations.Handler
	Services          *services.Handler
	ServiceCategories *servicecategories.Handler
	Team              *team.Handler
	MerchantReviews   *merchantReviews.Handler
	Middleware        *middleware.Manager
}

func NewRouter(h *Handlers) *httputil.Router {
	r := httputil.NewRouter()

	r.Use(h.Middleware.ClientIP())
	// 1MB
	r.Use(chiMiddleware.RequestSize(1 << 20))
	r.Use(chiMiddleware.Logger)
	r.Use(chiMiddleware.Compress(5))
	r.Use(chiMiddleware.AllowContentType("application/json"))
	// r.Use(chiMiddleware.Recoverer)
	r.UseFunc(h.Middleware.RequestID)

	r.Route("/api/v1", func(r *httputil.Router) {
		r.Mount("/auth", h.Auth.Routes())
		r.Mount("/currencies", h.Currencies.Routes())
		r.Mount("/integrations", h.Integrations.Routes())
		r.Mount("/invitations", h.Invitations.Routes())
		r.Mount("/users", h.Users.Routes())
		r.Mount("/favorites", h.Favorites.Routes())
		r.Mount("/images", h.Media.Routes())
		r.Mount("/public/merchants/{merchantName}/locations/{locationId}/reviews", h.PublicReviews.Routes())
		r.Mount("/public/merchants/{merchantName}", h.PublicMerchants.Routes())
		r.Mount("/public/bookings", h.PublicBookings.Routes())
		r.WithFunc(h.Middleware.JwtAuthentication).Post("/merchants/check-url", h.Merchants.CheckUrl)
		r.Route("/merchants/{merchantId}", func(r *httputil.Router) {
			r.UseFunc(h.Middleware.JwtAuthentication)
			r.UseFunc(h.Middleware.EmployeeAuthentication)

			r.Get("/me", h.Merchants.Me)

			r.WithFunc(h.Middleware.RequirePermission(permission.DeleteMerchant)).Delete("/", h.Merchants.Delete)
			r.WithFunc(h.Middleware.RequirePermission(permission.RenameMerchant)).Patch("/name", h.Merchants.UpdateName)

			r.Group(func(r *httputil.Router) {
				r.UseFunc(h.Middleware.RequirePermission(permission.EditSettings))

				r.WithFunc(h.Middleware.RateLimitByUser(30, time.Hour)).Post("/logo", h.Merchants.CreateLogoUpload)
				r.Delete("/logo", h.Merchants.RemoveLogo)

				r.Patch("/settings/merchant-profile", h.Merchants.UpdateMerchantProfileSettings)
				r.Get("/settings/currency-change-preview", h.Merchants.GetCurrencyChangePreview)
				r.Patch("/settings/scheduling", h.Merchants.UpdateSchedulingSettings)
				r.Patch("/settings/business-hours", h.Merchants.UpdateBusinessHoursSettings)
			})

			r.Get("/settings/merchant-profile", h.Merchants.GetMerchantProfileSettings)
			r.Get("/settings/scheduling", h.Merchants.GetSchedulingSettings)
			r.Get("/settings/business-hours", h.Merchants.GetBusinessHoursSettings)
			r.Get("/settings/business-hours/normalized", h.Merchants.GetNormalizedBusinessHours)

			r.Get("/calendar/team", h.Merchants.GetTeamForCalendar)
			r.Get("/calendar/services", h.Merchants.GetServicesForCalendar)
			r.Get("/calendar/customers", h.Merchants.GetCustomersForCalendar)
			r.Get("/calendar/events", h.Merchants.GetCalendarEvents)

			r.Get("/integrations/google/calendar", h.Merchants.GoogleCalendar)

			r.Mount("/bookings", h.Bookings.Routes())
			r.Mount("/blocked-times", h.BlockedTimes.Routes())
			r.Mount("/blocked-time-types", h.BlockedTimeTypes.Routes())
			r.Mount("/customers", h.Customers.Routes())
			r.Mount("/dashboard", h.Dashboard.Routes())
			r.Mount("/locations", h.Locations.Routes())
			r.Mount("/reviews", h.MerchantReviews.Routes())
			r.Mount("/services", h.Services.Routes())
			r.Mount("/service-categories", h.ServiceCategories.Routes())
			r.Mount("/team", h.Team.Routes())
		})
	})

	jabulani := jabulaniRouter()
	tango := tangoRouter(h.MerchantPage)

	r.NotFound(func(w http.ResponseWriter, r *http.Request) error {
		host := r.Host

		if strings.HasPrefix(host, "app.") {
			jabulani.ServeHTTP(w, r)
		} else {
			tango.ServeHTTP(w, r)
		}

		return nil
	})

	return r
}

func jabulaniRouter() chi.Router {
	r := chi.NewRouter()

	jabulaniRoutes := []string{
		"/",
		"/login",
		"/signup",
		"/calendar",
		"/calendar/bookings/{bookingId}",
		"/settings",
		"/settings/merchant",
		"/settings/business-hours",
		"/settings/billing",
		"/settings/calendar",
		"/settings/scheduling",
		"/settings/blocked-time-types",
		"/settings/location",
		"/settings/integrations",
		"/services",
		"/services/new",
		"/services/edit/{id}",
		"/services/team-member-settings/{id}",
		"/customers",
		"/customers/new",
		"/customers/edit/{id}",
		"/customers/{customerId}",
		"/reviews",
		"/dashboard",
		"/team",
		"/team/members",
		"/team/members/new",
		"/team/members/{id}",
		"/team/members/edit/{id}",
		"/menu",
	}

	dist, assets := jabulani.StaticFilesPath()

	for _, route := range jabulaniRoutes {
		r.Get(route, func(w http.ResponseWriter, r *http.Request) {
			http.ServeFileFS(w, r, dist, "index.html")
		})
	}

	r.Get("/assets/*", serveAssets(assets))

	r.Get("/theme.js", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFileFS(w, r, dist, "theme.js")
	})

	return r
}

func tangoRouter(merchantPage *merchantpage.Handler) chi.Router {
	r := chi.NewRouter()

	tangoRoutes := []string{
		"/",
		"/login",
		"/signup",
		"/signup/verify",
		"/forgot-password",
		"/reset-password",
		"/invitations",
		"/invitations/calendar",
		"/home",
		"/bookings",
		"/bookings/{bookingId}",
		"/settings",
		"/favorites",
		"/profile",
		"/profile/edit",
		"/m/{merchant_url}/book",
		"/m/{merchant_url}/book/completed",
		"/m/{merchant_url}/{locationId}/reviews",
	}

	dist, assets := tango.StaticFilesPath()

	r.Get("/m/{merchantName}", merchantPage.ServeHTTP)

	for _, route := range tangoRoutes {
		r.Get(route, func(w http.ResponseWriter, r *http.Request) {
			http.ServeFileFS(w, r, dist, "index.html")
		})
	}

	r.Get("/assets/*", serveAssets(assets))

	r.Get("/theme.js", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFileFS(w, r, dist, "theme.js")
	})

	return r
}

// Vite puts a content hash in the asset file names, so they can be cached forever.
func serveAssets(assets fs.FS) http.HandlerFunc {
	fileServer := http.StripPrefix("/assets/", http.FileServerFS(assets))

	return func(w http.ResponseWriter, r *http.Request) {
		// http.FileServerFS would list the directory's files
		if strings.HasSuffix(r.URL.Path, "/") {
			http.NotFound(w, r)
			return
		}

		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		fileServer.ServeHTTP(w, r)
	}
}

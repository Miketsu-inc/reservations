package currencies

import (
	"net/http"

	"github.com/miketsu-inc/reservations/backend/internal/api/middleware"
	"github.com/miketsu-inc/reservations/backend/pkg/currencyx"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
)

type Handler struct {
	middleware *middleware.Manager
}

func NewHandler(m *middleware.Manager) *Handler {
	return &Handler{middleware: m}
}

func (h *Handler) Routes() *httputil.Router {
	r := httputil.NewRouter()

	r.Group(func(r *httputil.Router) {
		r.UseFunc(h.middleware.JwtAuthentication)

		r.Get("/", h.GetCurrencies)
	})

	return r
}

type currencyResp struct {
	Code string `json:"code"`
	Step string `json:"step"`
}

func (h *Handler) GetCurrencies(w http.ResponseWriter, r *http.Request) error {
	supported := currencyx.Supported()

	resp := make([]currencyResp, len(supported))
	for i, c := range supported {
		resp[i] = currencyResp{Code: c.Code, Step: c.Step}
	}

	httputil.Success(w, http.StatusOK, resp)

	return nil
}

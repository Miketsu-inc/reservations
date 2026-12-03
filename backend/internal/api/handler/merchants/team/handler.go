package team

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/miketsu-inc/reservations/backend/internal/api/middleware"
	"github.com/miketsu-inc/reservations/backend/internal/permission"
	mediaServ "github.com/miketsu-inc/reservations/backend/internal/service/media"
	teamServ "github.com/miketsu-inc/reservations/backend/internal/service/team"
	"github.com/miketsu-inc/reservations/backend/internal/types"
	"github.com/miketsu-inc/reservations/backend/pkg/httputil"
	"github.com/miketsu-inc/reservations/backend/pkg/validate"
)

type Handler struct {
	service    *teamServ.Service
	mediaServ  *mediaServ.Service
	middleware *middleware.Manager
}

func NewHandler(s *teamServ.Service, ms *mediaServ.Service, m *middleware.Manager) *Handler {
	return &Handler{service: s, mediaServ: ms, middleware: m}
}

func (h *Handler) Routes() *httputil.Router {
	r := httputil.NewRouter()

	r.Get("/{id}/preferences", h.GetPreferences)
	r.Patch("/{id}/preferences", h.UpdatePreferences)

	r.WithFunc(h.middleware.RateLimitByUser(30, time.Hour)).Post("/{id}/avatar", h.CreateAvatarUpload)
	r.Delete("/{id}/avatar", h.RemoveAvatar)

	r.Group(func(r *httputil.Router) {
		r.UseFunc(h.middleware.RequirePermission(permission.ManageTeam))

		r.Post("/", h.NewMember)
		r.Put("/{id}", h.UpdateMember)
		r.Delete("/{id}", h.DeleteMember)
		r.Get("/{id}", h.GetMember)

		r.Get("/", h.GetTeam)

		r.Route("/invitations", func(r *httputil.Router) {
			r.Get("/", h.GetInvitations)
			r.Post("/", h.InviteMember)

			r.Post("/{id}/resend", h.ResendInvitation)
			r.Post("/{id}/revoke", h.RevokeInvitation)
		})
	})

	return r
}

type newMemberReq struct {
	Role        types.EmployeeRole `json:"role" validate:"required"`
	FirstName   string             `json:"first_name" validate:"required,max=100"`
	LastName    string             `json:"last_name" validate:"required,max=100"`
	Email       *string            `json:"email" validate:"omitempty,email,max=254"`
	PhoneNumber *string            `json:"phone_number" validate:"omitempty,e164"`
	IsActive    bool               `json:"is_active"`
}

func (h *Handler) NewMember(w http.ResponseWriter, r *http.Request) error {
	var req newMemberReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	err := h.service.NewMember(r.Context(), mapToNewMemberInput(req))
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "NewMember")
	}

	w.WriteHeader(http.StatusCreated)

	return nil
}

type updateMemberReq struct {
	Role        types.EmployeeRole `json:"role" validate:"required"`
	FirstName   *string            `json:"first_name" validate:"omitempty,max=100"`
	LastName    *string            `json:"last_name" validate:"omitempty,max=100"`
	Email       *string            `json:"email" validate:"omitempty,email,max=254"`
	PhoneNumber *string            `json:"phone_number" validate:"omitempty,e164"`
	IsActive    bool               `json:"is_active"`
}

func (h *Handler) UpdateMember(w http.ResponseWriter, r *http.Request) error {
	var req updateMemberReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	urlMemberId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid team member id")
	}

	err = h.service.UpdateMember(r.Context(), urlMemberId, mapToUpdateMemberInput(req))
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "UpdateMember")
	}

	return nil
}

func (h *Handler) DeleteMember(w http.ResponseWriter, r *http.Request) error {
	urlMemberId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid team member id")
	}

	err = h.service.DeleteMember(r.Context(), urlMemberId)
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "DeleteMember")
	}

	return nil
}

type getMemberResp struct {
	Id           int                `json:"id"`
	Role         types.EmployeeRole `json:"role"`
	IsUser       bool               `json:"is_user"`
	FirstName    *string            `json:"first_name"`
	LastName     *string            `json:"last_name"`
	Email        *string            `json:"email"`
	PhoneNumber  *string            `json:"phone_number"`
	IsActive     bool               `json:"is_active"`
	AvatarUrl    *string            `json:"avatar_url"`
	HasOwnAvatar bool               `json:"has_own_avatar"`
}

func (h *Handler) GetMember(w http.ResponseWriter, r *http.Request) error {
	urlMemberId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid team member id")
	}

	teamMember, err := h.service.GetMember(r.Context(), urlMemberId)
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "GetMember")
	}

	httputil.Success(w, http.StatusOK, mapToGetMemberResp(teamMember))

	return nil
}

func (h *Handler) GetTeam(w http.ResponseWriter, r *http.Request) error {
	team, err := h.service.GetTeam(r.Context())
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "GetTeam")
	}

	var result []getMemberResp
	for _, member := range team {
		result = append(result, mapToGetMemberResp(member))
	}

	httputil.Success(w, http.StatusOK, result)

	return nil
}

type getInvitationsResp struct {
	Id         int                            `json:"id"`
	Status     types.EmployeeInvitationStatus `json:"status"`
	Email      string                         `json:"email"`
	Role       types.EmployeeInvitationRole   `json:"role"`
	InvitedAt  time.Time                      `json:"invited_at"`
	ExpiresAt  time.Time                      `json:"expires_at"`
	RevokedAt  *time.Time                     `json:"revoked_at"`
	AcceptedAt *time.Time                     `json:"accepted_at"`
	DeclinedAt *time.Time                     `json:"declined_at"`
}

func (h *Handler) GetInvitations(w http.ResponseWriter, r *http.Request) error {
	invitations, err := h.service.GetInvitations(r.Context())
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "GetInvitations")
	}

	httputil.Success(w, http.StatusOK, mapToGetInvitationsResp(invitations))

	return nil
}

type inviteMemberReq struct {
	Email string                       `json:"email" validate:"required,email,max=254"`
	Role  types.EmployeeInvitationRole `json:"role" validate:"required"`
}

func (h *Handler) InviteMember(w http.ResponseWriter, r *http.Request) error {
	var req inviteMemberReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	err := h.service.InviteMember(r.Context(), strings.ToLower(req.Email), req.Role)
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "InviteMember")
	}

	w.WriteHeader(http.StatusCreated)

	return nil
}

func (h *Handler) ResendInvitation(w http.ResponseWriter, r *http.Request) error {
	urlInvitationId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid invitation id")
	}

	err = h.service.ResendInvitation(r.Context(), urlInvitationId)
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "ResendInvitation")
	}

	return nil
}

func (h *Handler) RevokeInvitation(w http.ResponseWriter, r *http.Request) error {
	urlInvitationId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid invitation id")
	}

	err = h.service.RevokeInvitation(r.Context(), urlInvitationId)
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "RevokeInvitation")
	}

	return nil
}

type getPreferencesResp struct {
	FirstDayOfWeek string `json:"first_day_of_week"`
	TimeFormat     string `json:"time_format"`
	CalendarView   string `json:"calendar_view"`
	TimeFrequency  string `json:"time_frequency"`
}

func (h *Handler) GetPreferences(w http.ResponseWriter, r *http.Request) error {
	urlMemberId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid team member id")
	}

	preferences, err := h.service.GetPreferences(r.Context(), urlMemberId)
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "GetPreferences")
	}

	httputil.Success(w, http.StatusOK, mapToGetPreferencesResp(preferences))

	return nil
}

type updatePreferencesReq struct {
	FirstDayOfWeek string `json:"first_day_of_week" validate:"oneof=Monday Sunday"`
	TimeFormat     string `json:"time_format" validate:"oneof=12-hour 24-hour"`
	CalendarView   string `json:"calendar_view" validate:"oneof=day 2day week"`
	TimeFrequency  string `json:"time_frequency" validate:"oneof=00:10 00:15 00:30"`
}

func (h *Handler) UpdatePreferences(w http.ResponseWriter, r *http.Request) error {
	var req updatePreferencesReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	urlMemberId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid team member id")
	}

	updatePreferencesInput, err := mapToUpdatePreferencesInput(req)
	if err != nil {
		return validate.NewError(err.Error())
	}

	err = h.service.UpdatePreferences(r.Context(), urlMemberId, updatePreferencesInput)
	if err != nil {
		return teamServ.ErrStatus.Resolve(err, "UpdatePreferences")
	}

	return nil
}

type createUploadReq struct {
	ContentType string `json:"content_type" validate:"required,eq=image/jpeg|eq=image/png|eq=image/webp"`
	Size        int64  `json:"size" validate:"required,min=1"`
}

type uploadResp struct {
	ImageId   uuid.UUID         `json:"image_id"`
	UploadUrl string            `json:"upload_url"`
	Method    string            `json:"method"`
	Headers   map[string]string `json:"headers"`
	ExpiresAt time.Time         `json:"expires_at"`
}

func (h *Handler) CreateAvatarUpload(w http.ResponseWriter, r *http.Request) error {
	var req createUploadReq

	if err := validate.ParseStruct(r, &req); err != nil {
		return err
	}

	employeeId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid team member id")
	}

	upload, err := h.mediaServ.CreateEmployeeAvatarUpload(r.Context(), employeeId, mapToUploadInput(req))
	if err != nil {
		return mediaServ.ErrStatus.Resolve(err, "CreateAvatarUpload")
	}

	httputil.Success(w, http.StatusCreated, mapToUploadResp(upload))

	return nil
}

func (h *Handler) RemoveAvatar(w http.ResponseWriter, r *http.Request) error {
	employeeId, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil {
		return validate.NewError("invalid team member id")
	}

	err = h.mediaServ.RemoveEmployeeAvatar(r.Context(), employeeId)
	if err != nil {
		return mediaServ.ErrStatus.Resolve(err, "RemoveAvatar")
	}

	w.WriteHeader(http.StatusNoContent)

	return nil
}

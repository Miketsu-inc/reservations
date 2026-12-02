package team

import (
	"strings"
	"time"

	"github.com/miketsu-inc/reservations/backend/internal/domain"
	mediaServ "github.com/miketsu-inc/reservations/backend/internal/service/media"
	teamServ "github.com/miketsu-inc/reservations/backend/internal/service/team"
	"github.com/miketsu-inc/reservations/backend/internal/utils"
)

func mapToNewMemberInput(in newMemberReq) teamServ.NewMemberInput {
	return teamServ.NewMemberInput{
		Role:        in.Role,
		FirstName:   in.FirstName,
		LastName:    in.LastName,
		Email:       utils.MapPtr(in.Email, strings.ToLower),
		PhoneNumber: in.PhoneNumber,
		IsActive:    in.IsActive,
	}
}

func mapToUpdateMemberInput(in updateMemberReq) teamServ.UpdateMemberInput {
	return teamServ.UpdateMemberInput{
		Role:        in.Role,
		FirstName:   in.FirstName,
		LastName:    in.LastName,
		Email:       utils.MapPtr(in.Email, strings.ToLower),
		PhoneNumber: in.PhoneNumber,
		IsActive:    in.IsActive,
	}
}

func mapToGetMemberResp(in domain.Employee) getMemberResp {
	return getMemberResp{
		Id:           in.Id,
		Role:         in.Role,
		IsUser:       in.UserId != nil,
		FirstName:    in.FirstName,
		LastName:     in.LastName,
		Email:        in.Email,
		PhoneNumber:  in.PhoneNumber,
		IsActive:     in.IsActive,
		AvatarUrl:    mediaServ.NewURL(in.AvatarImageId, mediaServ.VariantSmall),
		HasOwnAvatar: in.HasOwnAvatar,
	}
}

func mapToGetInvitationsResp(in []domain.EmployeeInvitation) []getInvitationsResp {
	invitations := make([]getInvitationsResp, len(in))

	for i, inv := range in {
		invitations[i] = getInvitationsResp{
			Id:         inv.Id,
			Status:     inv.Status,
			Email:      inv.Email,
			Role:       inv.Role,
			InvitedAt:  inv.InvitedAt,
			ExpiresAt:  inv.ExpiresAt,
			RevokedAt:  inv.RevokedAt,
			AcceptedAt: inv.AcceptedAt,
			DeclinedAt: inv.DeclinedAt,
		}
	}

	return invitations
}

func mapToGetPreferencesResp(in domain.EmployeePreferences) getPreferencesResp {
	return getPreferencesResp{
		FirstDayOfWeek: in.FirstDayOfWeek,
		TimeFormat:     in.TimeFormat,
		CalendarView:   in.CalendarView,
		TimeFrequency:  in.TimeFrequency.Format("15:04"),
	}
}

func mapToUpdatePreferencesInput(in updatePreferencesReq) (teamServ.UpdatePreferencesInput, error) {
	timeFreq, err := time.Parse("15:04", in.TimeFrequency)
	if err != nil {
		return teamServ.UpdatePreferencesInput{}, err
	}

	return teamServ.UpdatePreferencesInput{
		FirstDayOfWeek: in.FirstDayOfWeek,
		TimeFormat:     in.TimeFormat,
		CalendarView:   in.CalendarView,
		TimeFrequency:  timeFreq,
	}, nil
}

func mapToUploadInput(in createUploadReq) mediaServ.UploadInput {
	return mediaServ.UploadInput{
		ContentType: in.ContentType,
		Size:        in.Size,
	}
}

func mapToUploadResp(in mediaServ.UploadResult) uploadResp {
	headers := make(map[string]string, len(in.Request.Headers))
	for key := range in.Request.Headers {
		headers[key] = in.Request.Headers.Get(key)
	}

	return uploadResp{
		ImageId:   in.ImageId,
		UploadUrl: in.Request.URL,
		Method:    in.Request.Method,
		Headers:   headers,
		ExpiresAt: in.Request.ExpiresAt,
	}
}

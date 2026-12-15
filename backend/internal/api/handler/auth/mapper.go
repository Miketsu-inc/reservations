package auth

import (
	"strings"

	"github.com/miketsu-inc/reservations/backend/internal/permission"
	authServ "github.com/miketsu-inc/reservations/backend/internal/service/auth"
	mediaServ "github.com/miketsu-inc/reservations/backend/internal/service/media"
	teamServ "github.com/miketsu-inc/reservations/backend/internal/service/team"
	"github.com/miketsu-inc/reservations/backend/internal/types"
)

func mapToLoginInput(in loginReq) authServ.LoginInput {
	return authServ.LoginInput{
		Email:    strings.ToLower(in.Email),
		Password: in.Password,
	}
}

func mapToForgotPasswordInput(in forgotPasswordReq) authServ.ForgotPasswordInput {
	return authServ.ForgotPasswordInput{
		Email: strings.ToLower(in.Email),
	}
}

func mapToResetPassordInput(in resetPasswordReq) authServ.ResetPasswordInput {
	return authServ.ResetPasswordInput{
		Token:    in.Token,
		Password: in.Password,
	}
}

func mapToUserSignupInput(in userSignupReq) authServ.UserSignupInput {
	return authServ.UserSignupInput{
		FirstName:   strings.TrimSpace(in.FirstName),
		LastName:    strings.TrimSpace(in.LastName),
		Email:       strings.ToLower(strings.TrimSpace(in.Email)),
		PhoneNumber: in.PhoneNumber,
		Password:    in.Password,
	}
}

func mapToVerifySignupInput(in verifySignupReq) authServ.VerifySignupInput {
	return authServ.VerifySignupInput{
		Token: in.SignupToken,
		Code:  in.Code,
	}
}

func mapToResendSignupCodeInput(in resendSignupCodeReq) authServ.ResendSignupCodeInput {
	return authServ.ResendSignupCodeInput{
		Token: in.SignupToken,
	}
}

func mapToMerchantSignupInput(in merchantSignupReq) authServ.MerchantSignupInput {
	return authServ.MerchantSignupInput{
		Name:         in.Name,
		ContactEmail: strings.ToLower(in.ContactEmail),
		Timezone:     in.Timezone,
	}
}

func mapToMeResp(in teamServ.MeResult) meResp {
	memberships := make([]membershipsResp, len(in.Memberships))

	for i, e := range in.Memberships {
		memberships[i] = membershipsResp{
			MerchantId:      e.MerchantId,
			MerchantName:    e.MerchantName,
			MerchantUrlName: e.MerchantUrlName,
			EmployeeId:      e.Id,
			Role:            e.Role,
			CurrencyCode:    e.CurrencyCode,
			Permissions:     mapToPermissionsResp(permission.ForRole(e.Role)),
			AvatarUrl:       mediaServ.NewURL(e.AvatarImageId, mediaServ.VariantSmall),
		}
	}

	return meResp{
		UserId:      in.User.Id,
		FirstName:   in.User.FirstName,
		LastName:    in.User.LastName,
		Email:       in.User.Email,
		PhoneNumber: in.User.PhoneNumber,
		AvatarUrl:   mediaServ.NewURL(in.User.AvatarImageId, mediaServ.VariantSmall),
		Memberships: memberships,
	}
}

func mapToPermissionsResp(in permission.Grants) permissionsResp {
	return permissionsResp{
		Actions:         append([]permission.Action{}, in.Actions...),
		View:            in.View,
		Edit:            in.Edit,
		ManageableRoles: append([]types.EmployeeRole{}, in.Manage...),
	}
}

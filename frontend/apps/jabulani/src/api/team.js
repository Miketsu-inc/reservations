import { api, authQueries, uploadImage } from "@reservations/lib";
import { invalidateShownBookings } from "@reservations/jabulani/api/calendar";
import { invalidateCustomerBookingLists } from "@reservations/jabulani/api/customers";
import { invalidateDashboard } from "@reservations/jabulani/api/dashboard";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { serviceQueries } from "@reservations/jabulani/api/services";
import { mutationOptions, queryOptions } from "@tanstack/react-query";

export const teamQueries = {
  all: (merchantId) => [merchantId, "team"],

  list: (merchantId) =>
    queryOptions({
      queryKey: [...teamQueries.all(merchantId), "list"],
      queryFn: () => api.get(`/merchants/${merchantId}/team`),
    }),

  detail: (merchantId, employeeId) =>
    queryOptions({
      queryKey: [...teamQueries.all(merchantId), "detail", Number(employeeId)],
      queryFn: () => api.get(`/merchants/${merchantId}/team/${employeeId}`),
    }),

  // without permission to see the whole team, it's only yourself
  active: (merchantId) =>
    queryOptions({
      queryKey: [...teamQueries.all(merchantId), "active"],
      queryFn: () => api.get(`/merchants/${merchantId}/calendar/team`),
    }),

  invitations: (merchantId) =>
    queryOptions({
      queryKey: [...teamQueries.all(merchantId), "invitations"],
      queryFn: () => api.get(`/merchants/${merchantId}/team/invitations`),
    }),
};

function invalidateList(client, merchantId) {
  void client.invalidateQueries({
    queryKey: teamQueries.list(merchantId).queryKey,
  });
  void client.invalidateQueries({
    queryKey: teamQueries.active(merchantId).queryKey,
  });
  void client.invalidateQueries({
    queryKey: serviceQueries.all(merchantId),
    predicate: ({ queryKey }) => queryKey.at(-1) === "team-member-settings",
  });
}

function invalidateReviews(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...reviewQueries.all(merchantId), "list"],
  });
}

function invalidateEmployee(client, merchantId, employeeId) {
  invalidateList(client, merchantId);
  void client.invalidateQueries({
    queryKey: teamQueries.detail(merchantId, employeeId).queryKey,
  });
  invalidateReviews(client, merchantId);
}

function invalidateAssignments(client, merchantId) {
  void client.invalidateQueries({
    queryKey: serviceQueries.list(merchantId).queryKey,
  });
  void client.invalidateQueries({
    queryKey: [...serviceQueries.all(merchantId), "detail"],
  });
  void client.invalidateQueries({
    queryKey: serviceQueries.active(merchantId).queryKey,
  });
  invalidateShownBookings(client, merchantId);
}

function invalidateBookingsMember(client, merchantId) {
  invalidateDashboard(client, merchantId);
  invalidateCustomerBookingLists(client, merchantId);
}

function invalidateMe(client) {
  return client.invalidateQueries({ queryKey: authQueries.me().queryKey });
}

function invalidateAvatar(client, merchantId, employeeId, isCurrentUser) {
  invalidateEmployee(client, merchantId, employeeId);
  invalidateBookingsMember(client, merchantId);
  if (isCurrentUser) return invalidateMe(client);
}

function invalidateInvitations(client, merchantId) {
  void client.invalidateQueries({
    queryKey: teamQueries.invitations(merchantId).queryKey,
  });
}

export const teamMutations = {
  create: (merchantId) =>
    mutationOptions({
      mutationFn: (employee) =>
        api.post(`/merchants/${merchantId}/team`, employee),
      onSuccess: (_data, _employee, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateDashboard(client, merchantId);
      },
    }),

  // compared with the cached details, which are still the old ones
  update: (merchantId, currentEmployeeId) =>
    mutationOptions({
      mutationFn: (employee) =>
        api.put(`/merchants/${merchantId}/team/${employee.id}`, employee),
      onSuccess: (_data, employee, _result, { client }) => {
        const detailKey = teamQueries.detail(merchantId, employee.id).queryKey;
        const previous = client.getQueryData(detailKey);
        const renamed =
          "first_name" in employee &&
          (previous?.first_name !== employee.first_name ||
            previous?.last_name !== employee.last_name);
        const activeChanged = previous?.is_active !== employee.is_active;
        const roleChanged = previous?.role !== employee.role;

        invalidateList(client, merchantId);
        void client.invalidateQueries({ queryKey: detailKey });
        if (renamed) {
          invalidateReviews(client, merchantId);
          invalidateBookingsMember(client, merchantId);
        }
        if (activeChanged) invalidateAssignments(client, merchantId);
        if (roleChanged) invalidateDashboard(client, merchantId);
        if (
          employee.id === currentEmployeeId &&
          (activeChanged || roleChanged)
        ) {
          return invalidateMe(client);
        }
      },
    }),

  delete: (merchantId) =>
    mutationOptions({
      mutationFn: (employeeId) =>
        api.delete(`/merchants/${merchantId}/team/${employeeId}`),
      onSuccess: (_data, employeeId, _result, { client }) => {
        invalidateList(client, merchantId);
        void client.invalidateQueries({
          queryKey: teamQueries.detail(merchantId, employeeId).queryKey,
          // it's deleted, refetching it would 404
          refetchType: "none",
        });
        invalidateReviews(client, merchantId);
        invalidateAssignments(client, merchantId);
        invalidateBookingsMember(client, merchantId);
      },
    }),

  invite: (merchantId) =>
    mutationOptions({
      mutationFn: ({ email, role }) =>
        api.post(`/merchants/${merchantId}/team/invitations`, { email, role }),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateInvitations(client, merchantId),
    }),

  revokeInvitation: (merchantId) =>
    mutationOptions({
      mutationFn: (invitationId) =>
        api.post(
          `/merchants/${merchantId}/team/invitations/${invitationId}/revoke`
        ),
      onSuccess: (_data, _invitationId, _result, { client }) =>
        invalidateInvitations(client, merchantId),
    }),

  resendInvitation: (merchantId) =>
    mutationOptions({
      mutationFn: (invitationId) =>
        api.post(
          `/merchants/${merchantId}/team/invitations/${invitationId}/resend`
        ),
      onSuccess: (_data, _invitationId, _result, { client }) =>
        invalidateInvitations(client, merchantId),
    }),

  // awaited, the routes read your own avatar from the cached "me"
  uploadAvatar: (merchantId, employeeId, isCurrentUser) =>
    mutationOptions({
      mutationFn: ({ file, crop }) =>
        uploadImage(
          `/merchants/${merchantId}/team/${employeeId}/avatar`,
          file,
          crop
        ),
      onSuccess: (_image, _variables, _result, { client }) =>
        invalidateAvatar(client, merchantId, employeeId, isCurrentUser),
    }),

  removeAvatar: (merchantId, employeeId, isCurrentUser) =>
    mutationOptions({
      mutationFn: () =>
        api.delete(`/merchants/${merchantId}/team/${employeeId}/avatar`),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateAvatar(client, merchantId, employeeId, isCurrentUser),
    }),
};

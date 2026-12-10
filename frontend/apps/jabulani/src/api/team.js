import { api, authQueries, uploadImage } from "@reservations/lib";
import {
  calendarQueries,
  invalidateShownBookings,
} from "@reservations/jabulani/api/calendar";
import { invalidateDashboardBookings } from "@reservations/jabulani/api/dashboard";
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
      // route params are strings, employee ids in responses are numbers
      queryKey: [...teamQueries.all(merchantId), "detail", Number(employeeId)],
      queryFn: () => api.get(`/merchants/${merchantId}/team/${employeeId}`),
    }),

  invitations: (merchantId) =>
    queryOptions({
      queryKey: [...teamQueries.all(merchantId), "invitations"],
      queryFn: () => api.get(`/merchants/${merchantId}/team/invitations`),
    }),
};

// Invalidation isn't awaited, see api/services.js
// The calendar's team member list shows names, avatars and active state too.
function invalidateList(client, merchantId) {
  void client.invalidateQueries({
    queryKey: teamQueries.list(merchantId).queryKey,
  });
  void client.invalidateQueries({
    queryKey: calendarQueries.team(merchantId).queryKey,
  });
}

// used by the avatar upload too
function invalidateEmployee(client, merchantId, employeeId) {
  invalidateList(client, merchantId);
  void client.invalidateQueries({
    queryKey: teamQueries.detail(merchantId, employeeId).queryKey,
  });
}

// the dashboard's bookings show the team member's avatar
function invalidateAvatar(client, merchantId, employeeId, isCurrentUser) {
  invalidateEmployee(client, merchantId, employeeId);
  invalidateDashboardBookings(client, merchantId);
  if (isCurrentUser) {
    return client.invalidateQueries({ queryKey: authQueries.me().queryKey });
  }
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
      onSuccess: (_data, _employee, _result, { client }) =>
        invalidateList(client, merchantId),
    }),

  // deactivating a member shows their bookings as unassigned
  update: (merchantId) =>
    mutationOptions({
      mutationFn: (employee) =>
        api.put(`/merchants/${merchantId}/team/${employee.id}`, employee),
      onSuccess: (_data, employee, _result, { client }) => {
        invalidateEmployee(client, merchantId, employee.id);
        invalidateShownBookings(client, merchantId);
      },
    }),

  // The deleted member's bookings become unassigned.
  // Not the member itself: refetching the deleted member would 404.
  delete: (merchantId) =>
    mutationOptions({
      mutationFn: (employeeId) =>
        api.delete(`/merchants/${merchantId}/team/${employeeId}`),
      onSuccess: (_data, _employeeId, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateShownBookings(client, merchantId);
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

  // Your own avatar is in "me" too, which the routes read when they load.
  // That refetch is awaited, so mutateAsync resolves once "me" is fresh.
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

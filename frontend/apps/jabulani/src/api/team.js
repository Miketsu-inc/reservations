import { api } from "@reservations/lib";
import { calendarQueries } from "@reservations/jabulani/api/calendar";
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

export function invalidateEmployee(client, merchantId, employeeId) {
  invalidateList(client, merchantId);
  void client.invalidateQueries({
    queryKey: teamQueries.detail(merchantId, employeeId).queryKey,
  });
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

  update: (merchantId) =>
    mutationOptions({
      mutationFn: (employee) =>
        api.put(`/merchants/${merchantId}/team/${employee.id}`, employee),
      onSuccess: (_data, employee, _result, { client }) =>
        invalidateEmployee(client, merchantId, employee.id),
    }),

  delete: (merchantId) =>
    mutationOptions({
      mutationFn: (employeeId) =>
        api.delete(`/merchants/${merchantId}/team/${employeeId}`),
      // only the lists: refetching the deleted employee would 404
      onSuccess: (_data, _employeeId, _result, { client }) =>
        invalidateList(client, merchantId),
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
};

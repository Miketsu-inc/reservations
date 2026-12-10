import {
  calendarQueries,
  invalidateCalendarBookings,
} from "@reservations/jabulani/api/calendar";
import { api } from "@reservations/lib";
import { mutationOptions, queryOptions } from "@tanstack/react-query";

export const serviceQueries = {
  all: (merchantId) => [merchantId, "services"],

  list: (merchantId) =>
    queryOptions({
      queryKey: [...serviceQueries.all(merchantId), "list"],
      queryFn: () => api.get(`/merchants/${merchantId}/services`),
    }),

  detail: (merchantId, serviceId) =>
    queryOptions({
      // route params are strings, service ids in responses are numbers
      queryKey: [
        ...serviceQueries.all(merchantId),
        "detail",
        Number(serviceId),
      ],
      queryFn: () => api.get(`/merchants/${merchantId}/services/${serviceId}`),
    }),

  teamMemberSettings: (merchantId, serviceId) =>
    queryOptions({
      queryKey: [
        ...serviceQueries.detail(merchantId, serviceId).queryKey,
        "team-member-settings",
      ],
      queryFn: () =>
        api.get(
          `/merchants/${merchantId}/services/${serviceId}/team-member-settings`
        ),
    }),

  formOptions: (merchantId) =>
    queryOptions({
      queryKey: [...serviceQueries.all(merchantId), "form-options"],
      queryFn: () => api.get(`/merchants/${merchantId}/services/form-options`),
    }),
};

// Invalidation isn't awaited, so mutateAsync resolves as soon as the request
// succeeds and pages can navigate away without waiting for refetches.
function invalidateList(client, merchantId) {
  void client.invalidateQueries({
    queryKey: serviceQueries.list(merchantId).queryKey,
  });
}

function invalidateFormOptions(client, merchantId) {
  void client.invalidateQueries({
    queryKey: serviceQueries.formOptions(merchantId).queryKey,
  });
}

// The calendar's booking panel lists the services with their categories,
// team members and durations.
function invalidateCalendarServices(client, merchantId) {
  void client.invalidateQueries({
    queryKey: calendarQueries.services(merchantId).queryKey,
  });
}

export const serviceMutations = {
  create: (merchantId) =>
    mutationOptions({
      mutationFn: (service) =>
        api.post(`/merchants/${merchantId}/services`, service),
      onSuccess: (_data, _service, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateCalendarServices(client, merchantId);
      },
    }),

  // The detail key also prefixes the team member settings, which show the
  // service's duration and price as defaults. Bookings show the service color.
  update: (merchantId) =>
    mutationOptions({
      mutationFn: (service) =>
        api.put(`/merchants/${merchantId}/services/${service.id}`, service),
      onSuccess: (_data, service, _result, { client }) => {
        invalidateList(client, merchantId);
        void client.invalidateQueries({
          queryKey: serviceQueries.detail(merchantId, service.id).queryKey,
        });
        invalidateCalendarServices(client, merchantId);
        invalidateCalendarBookings(client, merchantId);
      },
    }),

  // Bookings lose the deleted service's color.
  // Not the service itself: refetching the deleted service would 404.
  delete: (merchantId) =>
    mutationOptions({
      mutationFn: (serviceId) =>
        api.delete(`/merchants/${merchantId}/services/${serviceId}`),
      onSuccess: (_data, _serviceId, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateCalendarServices(client, merchantId);
        invalidateCalendarBookings(client, merchantId);
      },
    }),

  setActive: (merchantId) =>
    mutationOptions({
      mutationFn: ({ serviceId, isActive }) =>
        api.patch(
          `/merchants/${merchantId}/services/${serviceId}/${isActive ? "activate" : "deactivate"}`
        ),
      onSuccess: (_data, { serviceId }, _result, { client }) => {
        invalidateList(client, merchantId);
        void client.invalidateQueries({
          queryKey: serviceQueries.detail(merchantId, serviceId).queryKey,
          exact: true,
        });
        invalidateCalendarServices(client, merchantId);
      },
    }),

  reorder: (merchantId) =>
    mutationOptions({
      mutationFn: ({ categoryId, serviceIds }) =>
        api.put(`/merchants/${merchantId}/services/reorder`, {
          category_id: categoryId,
          services: serviceIds,
        }),
      onSuccess: (_data, _variables, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateCalendarServices(client, merchantId);
      },
    }),

  // the list and the form show which team members are assigned
  updateTeamMemberSettings: (merchantId) =>
    mutationOptions({
      mutationFn: ({ serviceId, employees }) =>
        api.put(
          `/merchants/${merchantId}/services/${serviceId}/team-member-settings`,
          { employees }
        ),
      onSuccess: (_data, { serviceId }, _result, { client }) => {
        invalidateList(client, merchantId);
        void client.invalidateQueries({
          queryKey: serviceQueries.detail(merchantId, serviceId).queryKey,
        });
        invalidateCalendarServices(client, merchantId);
      },
    }),

  // a new category is still empty, so the calendar doesn't show it
  createCategory: (merchantId) =>
    mutationOptions({
      mutationFn: ({ name }) =>
        api.post(`/merchants/${merchantId}/service-categories`, { name }),
      onSuccess: (_data, _variables, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateFormOptions(client, merchantId);
      },
    }),

  updateCategory: (merchantId) =>
    mutationOptions({
      mutationFn: ({ categoryId, name }) =>
        api.put(`/merchants/${merchantId}/service-categories/${categoryId}`, {
          name,
        }),
      onSuccess: (_data, _variables, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateFormOptions(client, merchantId);
        invalidateCalendarServices(client, merchantId);
      },
    }),

  // its services become uncategorized, which changes their details too
  deleteCategory: (merchantId) =>
    mutationOptions({
      mutationFn: (categoryId) =>
        api.delete(`/merchants/${merchantId}/service-categories/${categoryId}`),
      onSuccess: (_data, _categoryId, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateFormOptions(client, merchantId);
        void client.invalidateQueries({
          queryKey: [...serviceQueries.all(merchantId), "detail"],
        });
        invalidateCalendarServices(client, merchantId);
      },
    }),

  reorderCategories: (merchantId) =>
    mutationOptions({
      mutationFn: (categoryIds) =>
        api.put(`/merchants/${merchantId}/service-categories/reorder`, {
          categories: categoryIds,
        }),
      onSuccess: (_data, _categoryIds, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateFormOptions(client, merchantId);
        invalidateCalendarServices(client, merchantId);
      },
    }),
};

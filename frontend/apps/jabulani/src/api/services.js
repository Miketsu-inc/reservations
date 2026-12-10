import { calendarQueries } from "@reservations/jabulani/api/calendar";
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
// The calendar's booking panel lists the services too.
function invalidateList(client, merchantId) {
  void client.invalidateQueries({
    queryKey: serviceQueries.list(merchantId).queryKey,
  });
  void client.invalidateQueries({
    queryKey: calendarQueries.services(merchantId).queryKey,
  });
}

// the detail key also prefixes the service's team member settings
function invalidateService(client, merchantId, serviceId) {
  invalidateList(client, merchantId);
  void client.invalidateQueries({
    queryKey: serviceQueries.detail(merchantId, serviceId).queryKey,
  });
}

function invalidateAll(client, merchantId) {
  void client.invalidateQueries({ queryKey: serviceQueries.all(merchantId) });
  void client.invalidateQueries({
    queryKey: calendarQueries.services(merchantId).queryKey,
  });
}

export const serviceMutations = {
  create: (merchantId) =>
    mutationOptions({
      mutationFn: (service) =>
        api.post(`/merchants/${merchantId}/services`, service),
      onSuccess: (_data, _service, _result, { client }) =>
        invalidateList(client, merchantId),
    }),

  update: (merchantId) =>
    mutationOptions({
      mutationFn: (service) =>
        api.put(`/merchants/${merchantId}/services/${service.id}`, service),
      onSuccess: (_data, service, _result, { client }) =>
        invalidateService(client, merchantId, service.id),
    }),

  delete: (merchantId) =>
    mutationOptions({
      mutationFn: (serviceId) =>
        api.delete(`/merchants/${merchantId}/services/${serviceId}`),
      // only the list: refetching the deleted service's detail would 404
      onSuccess: (_data, _serviceId, _result, { client }) =>
        invalidateList(client, merchantId),
    }),

  setActive: (merchantId) =>
    mutationOptions({
      mutationFn: ({ serviceId, isActive }) =>
        api.patch(
          `/merchants/${merchantId}/services/${serviceId}/${isActive ? "activate" : "deactivate"}`
        ),
      onSuccess: (_data, { serviceId }, _result, { client }) =>
        invalidateService(client, merchantId, serviceId),
    }),

  reorder: (merchantId) =>
    mutationOptions({
      mutationFn: ({ categoryId, serviceIds }) =>
        api.put(`/merchants/${merchantId}/services/reorder`, {
          category_id: categoryId,
          services: serviceIds,
        }),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateList(client, merchantId),
    }),

  updateTeamMemberSettings: (merchantId) =>
    mutationOptions({
      mutationFn: ({ serviceId, employees }) =>
        api.put(
          `/merchants/${merchantId}/services/${serviceId}/team-member-settings`,
          { employees }
        ),
      onSuccess: (_data, { serviceId }, _result, { client }) =>
        invalidateService(client, merchantId, serviceId),
    }),

  createCategory: (merchantId) =>
    mutationOptions({
      mutationFn: ({ name }) =>
        api.post(`/merchants/${merchantId}/service-categories`, { name }),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateAll(client, merchantId),
    }),

  updateCategory: (merchantId) =>
    mutationOptions({
      mutationFn: ({ categoryId, name }) =>
        api.put(`/merchants/${merchantId}/service-categories/${categoryId}`, {
          name,
        }),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateAll(client, merchantId),
    }),

  deleteCategory: (merchantId) =>
    mutationOptions({
      mutationFn: (categoryId) =>
        api.delete(`/merchants/${merchantId}/service-categories/${categoryId}`),
      onSuccess: (_data, _categoryId, _result, { client }) =>
        invalidateAll(client, merchantId),
    }),

  reorderCategories: (merchantId) =>
    mutationOptions({
      mutationFn: (categoryIds) =>
        api.put(`/merchants/${merchantId}/service-categories/reorder`, {
          categories: categoryIds,
        }),
      onSuccess: (_data, _categoryIds, _result, { client }) =>
        invalidateAll(client, merchantId),
    }),
};

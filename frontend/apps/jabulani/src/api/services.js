import { invalidateShownBookings } from "@reservations/jabulani/api/calendar";
import { invalidateCustomerBookingLists } from "@reservations/jabulani/api/customers";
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

  active: (merchantId) =>
    queryOptions({
      queryKey: [...serviceQueries.all(merchantId), "active"],
      queryFn: () => api.get(`/merchants/${merchantId}/calendar/services`),
    }),

  formOptions: (merchantId) =>
    queryOptions({
      queryKey: [...serviceQueries.all(merchantId), "form-options"],
      queryFn: () => api.get(`/merchants/${merchantId}/services/form-options`),
    }),
};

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

function invalidateActive(client, merchantId) {
  void client.invalidateQueries({
    queryKey: serviceQueries.active(merchantId).queryKey,
  });
}

function invalidateServiceColor(client, merchantId) {
  invalidateShownBookings(client, merchantId);
  invalidateCustomerBookingLists(client, merchantId);
}

export const serviceMutations = {
  create: (merchantId) =>
    mutationOptions({
      mutationFn: (service) =>
        api.post(`/merchants/${merchantId}/services`, service),
      onSuccess: (_data, _service, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateActive(client, merchantId);
      },
    }),

  // The detail key also prefixes the team member settings. The cached detail
  // still has the old color.
  update: (merchantId) =>
    mutationOptions({
      mutationFn: (service) =>
        api.put(`/merchants/${merchantId}/services/${service.id}`, service),
      onSuccess: (_data, service, _result, { client }) => {
        const detailKey = serviceQueries.detail(
          merchantId,
          service.id
        ).queryKey;
        const previousColor = client.getQueryData(detailKey)?.color;
        invalidateList(client, merchantId);
        void client.invalidateQueries({ queryKey: detailKey });
        invalidateActive(client, merchantId);
        if (previousColor !== service.color) {
          invalidateServiceColor(client, merchantId);
        }
      },
    }),

  delete: (merchantId) =>
    mutationOptions({
      mutationFn: (serviceId) =>
        api.delete(`/merchants/${merchantId}/services/${serviceId}`),
      onSuccess: (_data, serviceId, _result, { client }) => {
        invalidateList(client, merchantId);
        void client.invalidateQueries({
          queryKey: serviceQueries.detail(merchantId, serviceId).queryKey,
          // it's deleted, refetching it would 404
          refetchType: "none",
        });
        invalidateActive(client, merchantId);
        invalidateServiceColor(client, merchantId);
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
        invalidateActive(client, merchantId);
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
        invalidateActive(client, merchantId);
      },
    }),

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
        invalidateActive(client, merchantId);
      },
    }),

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
        invalidateActive(client, merchantId);
      },
    }),

  deleteCategory: (merchantId) =>
    mutationOptions({
      mutationFn: (categoryId) =>
        api.delete(`/merchants/${merchantId}/service-categories/${categoryId}`),
      onSuccess: (_data, categoryId, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateFormOptions(client, merchantId);
        void client.invalidateQueries({
          queryKey: [...serviceQueries.all(merchantId), "detail"],
          predicate: ({ queryKey, state }) =>
            queryKey.length === 4 && state.data?.category_id === categoryId,
        });
        invalidateActive(client, merchantId);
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
        invalidateActive(client, merchantId);
      },
    }),
};

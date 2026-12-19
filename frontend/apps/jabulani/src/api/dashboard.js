import { api } from "@reservations/lib";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";

export const dashboardQueries = {
  all: (merchantId) => [merchantId, "dashboard"],

  overview: (merchantId, period) =>
    queryOptions({
      queryKey: [...dashboardQueries.all(merchantId), "overview", period],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/dashboard/overview`, {
          params: { period },
        }),
      placeholderData: keepPreviousData,
    }),

  timeOff: (merchantId) =>
    queryOptions({
      queryKey: [...dashboardQueries.all(merchantId), "time-off"],
      queryFn: () => api.get(`/merchants/${merchantId}/dashboard/time-off`),
    }),

  customersDueBack: (merchantId) =>
    queryOptions({
      queryKey: [...dashboardQueries.all(merchantId), "customers-due-back"],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/dashboard/customers-due-back`),
    }),

  setup: (merchantId) =>
    queryOptions({
      queryKey: [...dashboardQueries.all(merchantId), "setup"],
      queryFn: () => api.get(`/merchants/${merchantId}/dashboard/setup`),
    }),
};

export function invalidateDashboard(client, merchantId) {
  void client.invalidateQueries({
    queryKey: dashboardQueries.all(merchantId),
  });
}

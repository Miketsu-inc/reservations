import { api } from "@reservations/lib";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";

export const dashboardQueries = {
  all: (merchantId) => [merchantId, "dashboard"],

  bookings: (merchantId, view) =>
    queryOptions({
      queryKey: [...dashboardQueries.all(merchantId), "bookings", view],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/dashboard/bookings/${view}`),
    }),

  statistics: (merchantId, period) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    return queryOptions({
      queryKey: [
        ...dashboardQueries.all(merchantId),
        "statistics",
        period,
        timeZone,
      ],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/dashboard/statistics`, {
          params: { period, time_zone: timeZone },
        }),
      placeholderData: keepPreviousData,
    });
  },

  revenue: (merchantId, period) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    return queryOptions({
      queryKey: [
        ...dashboardQueries.all(merchantId),
        "revenue",
        period,
        timeZone,
      ],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/dashboard/revenue`, {
          params: { period, time_zone: timeZone },
        }),
      placeholderData: keepPreviousData,
    });
  },
};

export function invalidateDashboardBookings(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...dashboardQueries.all(merchantId), "bookings"],
  });
}

export function invalidateDashboard(client, merchantId) {
  void client.invalidateQueries({
    queryKey: dashboardQueries.all(merchantId),
  });
}

import { api } from "@reservations/lib";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";

export const dashboardQueries = {
  all: (merchantId) => [merchantId, "dashboard"],

  // view is "upcoming" or "latest"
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

// Invalidation isn't awaited, see api/services.js
// The bookings lists show the service color, the participants and the team
// member's name and avatar.
export function invalidateDashboardBookings(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...dashboardQueries.all(merchantId), "bookings"],
  });
}

// adding, changing or removing bookings changes the statistics and revenue too
export function invalidateDashboard(client, merchantId) {
  void client.invalidateQueries({
    queryKey: dashboardQueries.all(merchantId),
  });
}

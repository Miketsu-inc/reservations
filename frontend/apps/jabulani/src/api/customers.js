import { invalidateShownBookings } from "@reservations/jabulani/api/calendar";
import { invalidateDashboard } from "@reservations/jabulani/api/dashboard";
import { api, BOOKING_STATUS_OPTIONS } from "@reservations/lib";
import {
  infiniteQueryOptions,
  keepPreviousData,
  mutationOptions,
  queryOptions,
} from "@tanstack/react-query";

const BOOKINGS_PAGE_SIZE = 8;

export const ALL_BOOKING_STATUSES = BOOKING_STATUS_OPTIONS.map(
  ({ value }) => value
);

export const customerQueries = {
  all: (merchantId) => [merchantId, "customers"],

  list: (merchantId) =>
    queryOptions({
      queryKey: [...customerQueries.all(merchantId), "list"],
      queryFn: () => api.get(`/merchants/${merchantId}/customers`),
    }),

  blacklist: (merchantId) =>
    queryOptions({
      queryKey: [...customerQueries.all(merchantId), "blacklist"],
      queryFn: () => api.get(`/merchants/${merchantId}/customers/blacklist`),
    }),

  // the calendar's booking panel picks from these, with when they last visited
  forBooking: (merchantId) =>
    queryOptions({
      queryKey: [...customerQueries.all(merchantId), "for-booking"],
      queryFn: () => api.get(`/merchants/${merchantId}/calendar/customers`),
    }),

  detail: (merchantId, customerId) =>
    queryOptions({
      queryKey: [...customerQueries.all(merchantId), "detail", customerId],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/customers/${customerId}`),
    }),

  stats: (merchantId, customerId) =>
    queryOptions({
      queryKey: [
        ...customerQueries.detail(merchantId, customerId).queryKey,
        "stats",
      ],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/customers/${customerId}/stats`),
    }),

  // Keyed by the params it sends: any time on the same day sends the same
  // "before", and the statuses in any order are the same filter.
  bookings: (
    merchantId,
    customerId,
    statuses = ALL_BOOKING_STATUSES,
    beforeDate = null
  ) => {
    const params = {
      customer_id: customerId,
      status: statuses.slice().sort().join(","),
      limit: BOOKINGS_PAGE_SIZE,
      ...(beforeDate && { before: startOfNextDay(beforeDate).toISOString() }),
    };

    return infiniteQueryOptions({
      queryKey: [
        ...customerQueries.detail(merchantId, customerId).queryKey,
        "bookings",
        params.status,
        params.before ?? null,
      ],
      queryFn: ({ pageParam }) =>
        api.get(`/merchants/${merchantId}/bookings`, {
          params: { ...params, cursor: pageParam },
        }),
      initialPageParam: "",
      getNextPageParam: (lastPage) =>
        lastPage.has_next_page ? lastPage.next_cursor : undefined,
      placeholderData: keepPreviousData,
    });
  },
};

function startOfNextDay(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() + 1);
  return result;
}

// Invalidation isn't awaited, see api/services.js
function invalidateList(client, merchantId) {
  void client.invalidateQueries({
    queryKey: customerQueries.list(merchantId).queryKey,
  });
}

function invalidateBlacklist(client, merchantId) {
  void client.invalidateQueries({
    queryKey: customerQueries.blacklist(merchantId).queryKey,
  });
}

// exact, so the customer's stats and bookings aren't refetched with it
function invalidateProfile(client, merchantId, customerId) {
  void client.invalidateQueries({
    queryKey: customerQueries.detail(merchantId, customerId).queryKey,
    exact: true,
  });
}

// Both lists show the booking counts, and the customer pages show the stats
// and bookings. Without customerIds every customer's are refreshed: changing
// or cancelling a booking can change customers the request doesn't name.
export function invalidateCustomerBookings(client, merchantId, customerIds) {
  invalidateList(client, merchantId);
  invalidateBlacklist(client, merchantId);
  void client.invalidateQueries({
    queryKey: [...customerQueries.all(merchantId), "detail"],
    predicate: ({ queryKey }) =>
      (!customerIds || customerIds.includes(queryKey[3])) &&
      (queryKey[4] === "stats" || queryKey[4] === "bookings"),
  });
}

// The customer pages' bookings show the service color and the team member.
export function invalidateCustomerBookingLists(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...customerQueries.all(merchantId), "detail"],
    predicate: ({ queryKey }) => queryKey[4] === "bookings",
  });
}

function invalidateForBooking(client, merchantId) {
  void client.invalidateQueries({
    queryKey: customerQueries.forBooking(merchantId).queryKey,
  });
}

// The booking panel lists the customers, and the bookings show the
// participants' names.
function invalidateShownCustomer(client, merchantId) {
  invalidateForBooking(client, merchantId);
  invalidateShownBookings(client, merchantId);
}

export const customerMutations = {
  create: (merchantId) =>
    mutationOptions({
      mutationFn: (customer) =>
        api.post(`/merchants/${merchantId}/customers`, customer),
      onSuccess: (_data, _customer, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateForBooking(client, merchantId);
      },
    }),

  // The customer is in one of the lists, the cached profile tells which.
  // Reviews show the user's own name, so they don't change.
  update: (merchantId) =>
    mutationOptions({
      mutationFn: (customer) =>
        api.put(`/merchants/${merchantId}/customers/${customer.id}`, customer),
      onSuccess: (_data, customer, _result, { client }) => {
        const isBlacklisted = client.getQueryData(
          customerQueries.detail(merchantId, customer.id).queryKey
        )?.is_blacklisted;
        if (isBlacklisted !== true) invalidateList(client, merchantId);
        if (isBlacklisted !== false) invalidateBlacklist(client, merchantId);
        invalidateProfile(client, merchantId, customer.id);
        invalidateShownCustomer(client, merchantId);
      },
    }),

  // Only customers added by hand can be deleted, and those can't be
  // blacklisted. Their bookings are deleted with them, which changes the
  // dashboard's statistics and revenue too.
  // Not the customer itself: refetching the deleted customer would 404.
  delete: (merchantId) =>
    mutationOptions({
      mutationFn: (customerId) =>
        api.delete(`/merchants/${merchantId}/customers/${customerId}`),
      onSuccess: (_data, _customerId, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateShownCustomer(client, merchantId);
        invalidateDashboard(client, merchantId);
      },
    }),

  blacklist: (merchantId) =>
    mutationOptions({
      mutationFn: ({ customerId, reason }) =>
        api.put(`/merchants/${merchantId}/customers/${customerId}/blacklist`, {
          id: customerId,
          blacklist_reason: reason,
        }),
      onSuccess: (_data, { customerId }, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateBlacklist(client, merchantId);
        invalidateProfile(client, merchantId, customerId);
      },
    }),

  unblacklist: (merchantId) =>
    mutationOptions({
      mutationFn: (customerId) =>
        api.delete(
          `/merchants/${merchantId}/customers/${customerId}/blacklist`
        ),
      onSuccess: (_data, customerId, _result, { client }) => {
        invalidateList(client, merchantId);
        invalidateBlacklist(client, merchantId);
        invalidateProfile(client, merchantId, customerId);
      },
    }),

  transferBookings: (merchantId) =>
    mutationOptions({
      mutationFn: ({ fromCustomerId, toCustomerId }) =>
        api.put(`/merchants/${merchantId}/customers/transfer`, {
          from_customer_id: fromCustomerId,
          to_customer_id: toCustomerId,
        }),
      onSuccess: (
        _data,
        { fromCustomerId, toCustomerId },
        _result,
        { client }
      ) => {
        invalidateCustomerBookings(client, merchantId, [
          fromCustomerId,
          toCustomerId,
        ]);
        invalidateShownCustomer(client, merchantId);
      },
    }),
};

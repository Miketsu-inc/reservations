import { invalidateCustomerBookings } from "@reservations/jabulani/api/customers";
import {
  invalidateDashboard,
  invalidateDashboardBookings,
} from "@reservations/jabulani/api/dashboard";
import { api } from "@reservations/lib";
import { mutationOptions, queryOptions } from "@tanstack/react-query";

export const calendarQueries = {
  all: (merchantId) => [merchantId, "calendar"],

  events: (merchantId, start, end) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    return queryOptions({
      queryKey: [
        ...calendarQueries.all(merchantId),
        "events",
        start,
        end,
        timeZone,
      ],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/calendar/events`, {
          params: { start, end, time_zone: timeZone },
        }),
    });
  },

  booking: (merchantId, bookingId) =>
    queryOptions({
      // route params are strings, booking ids in responses are numbers
      queryKey: [
        ...calendarQueries.all(merchantId),
        "booking",
        Number(bookingId),
      ],
      queryFn: () => api.get(`/merchants/${merchantId}/bookings/${bookingId}`),
    }),

  team: (merchantId) =>
    queryOptions({
      queryKey: [...calendarQueries.all(merchantId), "team"],
      queryFn: () => api.get(`/merchants/${merchantId}/calendar/team`),
    }),

  services: (merchantId) =>
    queryOptions({
      queryKey: [...calendarQueries.all(merchantId), "services"],
      queryFn: () => api.get(`/merchants/${merchantId}/calendar/services`),
    }),

  customers: (merchantId) =>
    queryOptions({
      queryKey: [...calendarQueries.all(merchantId), "customers"],
      queryFn: () => api.get(`/merchants/${merchantId}/calendar/customers`),
    }),
};

// Invalidation isn't awaited, see api/services.js
function invalidateEvents(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...calendarQueries.all(merchantId), "events"],
  });
}

function invalidateBooking(client, merchantId, bookingId) {
  void client.invalidateQueries({
    queryKey: calendarQueries.booking(merchantId, bookingId).queryKey,
  });
}

// Every place that shows bookings: the calendar events and booking details,
// and the dashboard's bookings lists. They show the service color, the
// participants and the team member, so changing those refreshes them all.
export function invalidateShownBookings(client, merchantId) {
  invalidateEvents(client, merchantId);
  void client.invalidateQueries({
    queryKey: [...calendarQueries.all(merchantId), "booking"],
  });
  invalidateDashboardBookings(client, merchantId);
}

// What adding, changing or removing a booking changes besides the events:
// the booking panel's customer list shows when they last visited, the
// customers their booking counts, stats and bookings, and the dashboard its
// bookings, statistics and revenue.
function invalidateBookingTotals(client, merchantId, customerIds) {
  void client.invalidateQueries({
    queryKey: calendarQueries.customers(merchantId).queryKey,
  });
  invalidateCustomerBookings(client, merchantId, customerIds);
  invalidateDashboard(client, merchantId);
}

export const calendarMutations = {
  createBooking: (merchantId) =>
    mutationOptions({
      mutationFn: (booking) =>
        api.post(`/merchants/${merchantId}/bookings`, booking),
      // new customers have no pages cached yet
      onSuccess: (_data, { customers }, _result, { client }) => {
        invalidateEvents(client, merchantId);
        invalidateBookingTotals(
          client,
          merchantId,
          customers.filter(({ id }) => id).map(({ id }) => id)
        );
      },
    }),

  updateBooking: (merchantId) =>
    mutationOptions({
      mutationFn: ({ bookingId, ...booking }) =>
        api.patch(`/merchants/${merchantId}/bookings/${bookingId}`, booking),
      // changing the following ones too changes their details
      onSuccess: (
        _data,
        { bookingId, update_all_future: updateAllFuture },
        _result,
        { client }
      ) => {
        invalidateEvents(client, merchantId);
        if (updateAllFuture) {
          void client.invalidateQueries({
            queryKey: [...calendarQueries.all(merchantId), "booking"],
          });
        } else {
          invalidateBooking(client, merchantId, bookingId);
        }
        invalidateBookingTotals(client, merchantId);
      },
    }),

  cancelBooking: (merchantId) =>
    mutationOptions({
      mutationFn: ({ bookingId, cancelFuture, reason }) =>
        api.delete(`/merchants/${merchantId}/bookings/${bookingId}`, {
          cancel_future: cancelFuture,
          cancellation_reason: reason,
        }),
      // not the booking itself: refetching the cancelled booking would 404
      onSuccess: (_data, _variables, _result, { client }) => {
        invalidateEvents(client, merchantId);
        invalidateBookingTotals(client, merchantId);
      },
    }),

  updateParticipantStatus: (merchantId) =>
    mutationOptions({
      mutationFn: ({ bookingId, participantId, status }) =>
        api.patch(
          `/merchants/${merchantId}/bookings/${bookingId}/participant/${participantId}`,
          { status }
        ),
      onSuccess: (_data, { bookingId }, _result, { client }) => {
        invalidateEvents(client, merchantId);
        invalidateBooking(client, merchantId, bookingId);
        invalidateBookingTotals(client, merchantId);
      },
    }),

  saveBlockedTime: (merchantId) =>
    mutationOptions({
      mutationFn: ({ id, ...blockedTime }) =>
        id == null
          ? api.post(`/merchants/${merchantId}/blocked-times`, blockedTime)
          : api.put(`/merchants/${merchantId}/blocked-times/${id}`, {
              id,
              ...blockedTime,
            }),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateEvents(client, merchantId),
    }),

  deleteBlockedTime: (merchantId) =>
    mutationOptions({
      mutationFn: (blockedTimeId) =>
        api.delete(`/merchants/${merchantId}/blocked-times/${blockedTimeId}`),
      onSuccess: (_data, _blockedTimeId, _result, { client }) =>
        invalidateEvents(client, merchantId),
    }),
};

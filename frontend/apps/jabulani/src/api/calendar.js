import {
  customerQueries,
  invalidateCustomerBookings,
} from "@reservations/jabulani/api/customers";
import { invalidateDashboard } from "@reservations/jabulani/api/dashboard";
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
      // the calendar can take over a request from the loader, which has no
      // retries by default
      retry: 3,
    });
  },

  booking: (merchantId, bookingId) =>
    queryOptions({
      queryKey: [
        ...calendarQueries.all(merchantId),
        "booking",
        Number(bookingId),
      ],
      queryFn: () => api.get(`/merchants/${merchantId}/bookings/${bookingId}`),
    }),
};

function invalidateEvents(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...calendarQueries.all(merchantId), "events"],
  });
}

function invalidateBlockedTimes(client, merchantId) {
  invalidateEvents(client, merchantId);
  invalidateDashboard(client, merchantId);
}

function invalidateBooking(client, merchantId, bookingId) {
  void client.invalidateQueries({
    queryKey: calendarQueries.booking(merchantId, bookingId).queryKey,
  });
}

export function invalidateShownBookings(client, merchantId) {
  invalidateEvents(client, merchantId);
  void client.invalidateQueries({
    queryKey: [...calendarQueries.all(merchantId), "booking"],
  });
  invalidateDashboard(client, merchantId);
}

function invalidateBookingTotals(client, merchantId, customerIds) {
  void client.invalidateQueries({
    queryKey: customerQueries.forBooking(merchantId).queryKey,
  });
  invalidateCustomerBookings(client, merchantId, customerIds);
  invalidateDashboard(client, merchantId);
}

export const calendarMutations = {
  createBooking: (merchantId) =>
    mutationOptions({
      mutationFn: (booking) =>
        api.post(`/merchants/${merchantId}/bookings`, booking),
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
      onSuccess: (_data, _variables, _result, { client }) => {
        invalidateEvents(client, merchantId);
        void client.invalidateQueries({
          queryKey: [...calendarQueries.all(merchantId), "booking"],
          // it's cancelled, refetching it would 404
          refetchType: "none",
        });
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
        invalidateBlockedTimes(client, merchantId),
    }),

  deleteBlockedTime: (merchantId) =>
    mutationOptions({
      mutationFn: (blockedTimeId) =>
        api.delete(`/merchants/${merchantId}/blocked-times/${blockedTimeId}`),
      onSuccess: (_data, _blockedTimeId, _result, { client }) =>
        invalidateBlockedTimes(client, merchantId),
    }),
};

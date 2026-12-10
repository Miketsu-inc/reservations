import { merchantQueries } from "@reservations/tango/api/merchants";
import { api } from "@reservations/lib";
import {
  infiniteQueryOptions,
  mutationOptions,
  queryOptions,
} from "@tanstack/react-query";

const PAGE_SIZE = 10;

// the logged in user's bookings
export const bookingQueries = {
  all: () => ["user-bookings"],

  // status is "upcoming", "completed" or "cancelled"
  list: (status) =>
    infiniteQueryOptions({
      queryKey: [...bookingQueries.all(), "list", status],
      queryFn: ({ pageParam }) =>
        api.get("/users/bookings", {
          params: { status, limit: PAGE_SIZE, cursor: pageParam },
        }),
      initialPageParam: "",
      getNextPageParam: (lastPage) =>
        lastPage.has_next_page ? lastPage.next_cursor : undefined,
    }),

  counts: () =>
    queryOptions({
      queryKey: [...bookingQueries.all(), "counts"],
      queryFn: () => api.get("/users/bookings/counts"),
    }),

  detail: (bookingId) =>
    queryOptions({
      // route params are strings, booking ids in responses are numbers
      queryKey: [...bookingQueries.all(), "detail", Number(bookingId)],
      queryFn: () => api.get(`/users/bookings/${bookingId}`),
    }),
};

// Invalidation isn't awaited, so mutateAsync resolves as soon as the request
// succeeds and pages can move on without waiting for refetches.
function invalidateLists(client) {
  void client.invalidateQueries({
    queryKey: [...bookingQueries.all(), "list"],
  });
  void client.invalidateQueries({ queryKey: bookingQueries.counts().queryKey });
}

function invalidateDetail(client, bookingId) {
  void client.invalidateQueries({
    queryKey: bookingQueries.detail(bookingId).queryKey,
  });
}

// The merchant's public reviews and their stats, on every location: the
// booking doesn't say which location it was at. The team lists show each
// member's rating and review count.
function invalidateMerchantReviews(client, merchantName) {
  for (const key of ["reviews", "active-team", "service-team"]) {
    void client.invalidateQueries({
      queryKey: [...merchantQueries.all(merchantName), key],
    });
  }
}

// A booked or freed up time changes the team member's availability for
// every service, not just the booked one.
function invalidateAvailability(client, merchantName) {
  void client.invalidateQueries({
    queryKey: [...merchantQueries.all(merchantName), "availability"],
  });
}

export const bookingMutations = {
  // The booked time is no longer free, for this and every other customer, and
  // the booking shows up in the user's bookings.
  create: () =>
    mutationOptions({
      mutationFn: (booking) => api.post("/public/bookings", booking),
      onSuccess: (_data, booking, _result, { client }) => {
        invalidateAvailability(client, booking.merchant_name);
        invalidateLists(client);
      },
    }),

  // the freed up time shows up as available again on the merchant's page
  cancel: () =>
    mutationOptions({
      mutationFn: (booking) => api.delete(`/users/bookings/${booking.id}`),
      onSuccess: (_data, booking, _result, { client }) => {
        invalidateLists(client);
        invalidateDetail(client, booking.id);
        invalidateAvailability(client, booking.merchant_url);
      },
    }),

  // review takes the booking it's for, so its details and the merchant's
  // public reviews can be refreshed
  createReview: () =>
    mutationOptions({
      mutationFn: ({ booking, rating, comment }) =>
        api.post(`/users/bookings/${booking.id}/review`, { rating, comment }),
      onSuccess: (_data, { booking }, _result, { client }) => {
        invalidateDetail(client, booking.id);
        invalidateMerchantReviews(client, booking.merchant_url);
      },
    }),

  updateReview: () =>
    mutationOptions({
      mutationFn: ({ booking, review, rating, comment }) =>
        api.put(`/users/reviews/${review.id}`, {
          rating,
          comment,
          booking_id: booking.id,
        }),
      onSuccess: (_data, { booking }, _result, { client }) => {
        invalidateDetail(client, booking.id);
        invalidateMerchantReviews(client, booking.merchant_url);
      },
    }),

  deleteReview: () =>
    mutationOptions({
      mutationFn: ({ review }) => api.delete(`/users/reviews/${review.id}`),
      onSuccess: (_data, { booking }, _result, { client }) => {
        invalidateDetail(client, booking.id);
        invalidateMerchantReviews(client, booking.merchant_url);
      },
    }),
};

import { favoriteQueries } from "@reservations/tango/api/favorites";
import { merchantQueries } from "@reservations/tango/api/merchants";
import { api } from "@reservations/lib";
import {
  infiniteQueryOptions,
  mutationOptions,
  queryOptions,
} from "@tanstack/react-query";

const PAGE_SIZE = 10;

export const bookingQueries = {
  all: () => ["user-bookings"],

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

  detail: (bookingId) =>
    queryOptions({
      queryKey: [...bookingQueries.all(), "detail", Number(bookingId)],
      queryFn: () => api.get(`/users/bookings/${bookingId}`),
    }),
};

function invalidateLists(client) {
  return client.invalidateQueries({
    queryKey: [...bookingQueries.all(), "list"],
  });
}

function invalidateDetail(client, bookingId) {
  return client.invalidateQueries({
    queryKey: bookingQueries.detail(bookingId).queryKey,
  });
}

// a review also shows on other bookings of the same service and team member
function invalidateDetails(client) {
  return client.invalidateQueries({
    queryKey: [...bookingQueries.all(), "detail"],
  });
}

// every location, the booking doesn't say which one it was at
function invalidateMerchantReviews(client, merchantName) {
  void client.invalidateQueries({ queryKey: favoriteQueries.list().queryKey });
  for (const key of ["reviews", "active-team", "service-team"]) {
    void client.invalidateQueries({
      queryKey: [...merchantQueries.all(merchantName), key],
    });
  }
}

// every service, the team member's time is taken for all of them
function invalidateAvailability(client, merchantName) {
  void client.invalidateQueries({
    queryKey: [...merchantQueries.all(merchantName), "availability"],
  });
}

export const bookingMutations = {
  create: () =>
    mutationOptions({
      mutationFn: (booking) => api.post("/public/bookings", booking),
      onSuccess: (_data, booking, _result, { client }) => {
        invalidateAvailability(client, booking.merchant_name);
        void invalidateLists(client);
      },
    }),

  cancel: () =>
    mutationOptions({
      mutationFn: (booking) => api.delete(`/users/bookings/${booking.id}`),
      onSuccess: (_data, booking, _result, { client }) => {
        void invalidateLists(client);
        void invalidateDetail(client, booking.id);
        invalidateAvailability(client, booking.merchant_url);
      },
    }),

  createReview: () =>
    mutationOptions({
      mutationFn: ({ booking, rating, comment }) =>
        api.post(`/users/bookings/${booking.id}/review`, { rating, comment }),
      onSuccess: (_data, { booking }, _result, { client }) => {
        void invalidateDetails(client);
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
        void invalidateDetails(client);
        invalidateMerchantReviews(client, booking.merchant_url);
      },
    }),

  // awaited, so the deleted review's buttons stay disabled until it's gone
  deleteReview: () =>
    mutationOptions({
      mutationFn: ({ review }) => api.delete(`/users/reviews/${review.id}`),
      onSuccess: (_data, { booking }, _result, { client }) => {
        invalidateMerchantReviews(client, booking.merchant_url);
        return invalidateDetails(client);
      },
    }),
};

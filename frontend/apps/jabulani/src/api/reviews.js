import { api, reviewFiltersToSearchParams } from "@reservations/lib";
import {
  infiniteQueryOptions,
  keepPreviousData,
  mutationOptions,
  queryOptions,
} from "@tanstack/react-query";

const PAGE_SIZE = 10;

export const reviewQueries = {
  all: (merchantId) => [merchantId, "reviews"],

  // keyed by the params it sends, the cursor aside
  list: (merchantId, filters = {}) => {
    const params = { sort: "newest", limit: PAGE_SIZE, ...filters };

    return infiniteQueryOptions({
      queryKey: [
        ...reviewQueries.all(merchantId),
        "list",
        reviewFiltersToSearchParams(params).toString(),
      ],
      queryFn: ({ pageParam }) =>
        api.get(`/merchants/${merchantId}/reviews`, {
          params: reviewFiltersToSearchParams({ ...params, cursor: pageParam }),
        }),
      initialPageParam: "",
      getNextPageParam: (lastPage) =>
        lastPage.has_next_page ? lastPage.next_cursor : undefined,
      placeholderData: keepPreviousData,
    });
  },

  stats: (merchantId) =>
    queryOptions({
      queryKey: [...reviewQueries.all(merchantId), "stats"],
      queryFn: () => api.get(`/merchants/${merchantId}/reviews/stats`),
    }),
};

// Invalidation isn't awaited, see api/services.js
// Replies and reports only change the list: the stats count reported reviews
// too, and don't count replies.
function invalidateList(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...reviewQueries.all(merchantId), "list"],
  });
}

export const reviewMutations = {
  reply: (merchantId) =>
    mutationOptions({
      mutationFn: ({ reviewId, comment }) =>
        api.post(`/merchants/${merchantId}/reviews/${reviewId}/reply`, {
          comment,
        }),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateList(client, merchantId),
    }),

  deleteReply: (merchantId) =>
    mutationOptions({
      mutationFn: (reviewId) =>
        api.delete(`/merchants/${merchantId}/reviews/${reviewId}/reply`),
      onSuccess: (_data, _reviewId, _result, { client }) =>
        invalidateList(client, merchantId),
    }),

  report: (merchantId) =>
    mutationOptions({
      mutationFn: ({ reviewId, reason, details }) =>
        api.post(`/merchants/${merchantId}/reviews/${reviewId}/report`, {
          reason,
          details,
        }),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateList(client, merchantId),
    }),
};

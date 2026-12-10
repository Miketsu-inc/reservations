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

  list: (merchantId, filters = {}) => {
    const employeeIdsKey =
      filters.employeeIds?.slice().sort().join(",") || "all";
    const serviceIdsKey = filters.serviceIds?.slice().sort().join(",") || "all";

    return infiniteQueryOptions({
      queryKey: [
        ...reviewQueries.all(merchantId),
        "list",
        filters.stars ?? "all",
        employeeIdsKey,
        serviceIdsKey,
        filters.hasReply ?? "all",
        filters.sort ?? "newest",
      ],
      queryFn: ({ pageParam }) =>
        api.get(`/merchants/${merchantId}/reviews`, {
          params: reviewFiltersToSearchParams({
            sort: "newest",
            limit: PAGE_SIZE,
            ...filters,
            cursor: pageParam,
          }),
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

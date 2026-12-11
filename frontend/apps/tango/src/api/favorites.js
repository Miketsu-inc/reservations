import { api, ApiError } from "@reservations/lib";
import { mutationOptions, queryOptions } from "@tanstack/react-query";

export const favoriteQueries = {
  all: () => ["favorites"],

  list: () =>
    queryOptions({
      queryKey: [...favoriteQueries.all(), "list"],
      queryFn: () => api.get("/favorites"),
    }),

  // logged out visitors get a 401, which just means not a favorite
  status: (merchantId, locationId) =>
    queryOptions({
      queryKey: [...favoriteQueries.all(), "status", merchantId, locationId],
      queryFn: async () => {
        try {
          const data = await api.get(
            `/favorites/merchants/${merchantId}/locations/${locationId}`
          );
          return { is_favorite: data.is_favorite, is_authenticated: true };
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            return { is_favorite: false, is_authenticated: false };
          }
          throw error;
        }
      },
      retry: false,
    }),
};

// awaited, so the buttons stay disabled until the new state is shown
function invalidateFavorite(client, merchantId, locationId) {
  return Promise.all([
    client.invalidateQueries({ queryKey: favoriteQueries.list().queryKey }),
    client.invalidateQueries({
      queryKey: favoriteQueries.status(merchantId, locationId).queryKey,
    }),
  ]);
}

export const favoriteMutations = {
  add: () =>
    mutationOptions({
      mutationFn: ({ merchantId, locationId }) =>
        api.post(`/favorites/merchants/${merchantId}/locations/${locationId}`),
      onSuccess: (_data, { merchantId, locationId }, _result, { client }) =>
        invalidateFavorite(client, merchantId, locationId),
    }),

  remove: () =>
    mutationOptions({
      mutationFn: ({ merchantId, locationId }) =>
        api.delete(
          `/favorites/merchants/${merchantId}/locations/${locationId}`
        ),
      onSuccess: (_data, { merchantId, locationId }, _result, { client }) =>
        invalidateFavorite(client, merchantId, locationId),
    }),
};

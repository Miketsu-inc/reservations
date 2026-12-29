import { api } from "@reservations/lib";
import { queryOptions } from "@tanstack/react-query";

export const currencyQueries = {
  list: () =>
    queryOptions({
      queryKey: ["currencies"],
      queryFn: () => api.get("/currencies"),
      staleTime: Infinity,
      gcTime: Infinity,
    }),
};

import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { api } from "./client.js";

export const authQueries = {
  me: () =>
    queryOptions({
      queryKey: ["me"],
      queryFn: () => api.get("/auth/me"),
      staleTime: 60 * 1000,
    }),
};

export const authMutations = {
  login: () =>
    mutationOptions({
      mutationFn: ({ email, password }) =>
        api.post("/auth/login", { email, password }),
      // after an expired session the cache can still hold another user's data
      onSuccess: (_data, _variables, _result, { client }) => client.clear(),
    }),

  logout: () =>
    mutationOptions({
      mutationFn: ({ allDevices = false } = {}) =>
        api.post(allDevices ? "/auth/logout/all" : "/auth/logout"),
      onSuccess: (_data, _variables, _result, { client }) => client.clear(),
    }),
};

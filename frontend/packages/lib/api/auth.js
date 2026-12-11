import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { api } from "./client.js";

export const authQueries = {
  me: () =>
    queryOptions({
      queryKey: ["me"],
      queryFn: () => api.get("/auth/me"),
    }),
};

export const authMutations = {
  login: () =>
    mutationOptions({
      mutationFn: ({ email, password }) =>
        api.post("/auth/login", { email, password }),
    }),

  logout: () =>
    mutationOptions({
      mutationFn: ({ allDevices = false } = {}) =>
        api.post(allDevices ? "/auth/logout/all" : "/auth/logout"),
      onSuccess: (_data, _variables, _result, { client }) => client.clear(),
    }),
};

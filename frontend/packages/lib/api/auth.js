import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { api } from "./client.js";

export const authQueries = {
  // The logged in user. A 401 means nobody is logged in, the _authenticated
  // routes redirect to the login page on it.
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

  // allDevices also ends the sessions on the user's other devices
  logout: () =>
    mutationOptions({
      mutationFn: ({ allDevices = false } = {}) =>
        api.post(allDevices ? "/auth/logout/all" : "/auth/logout"),
    }),
};

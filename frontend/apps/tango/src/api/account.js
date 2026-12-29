import { api, authQueries, uploadImage } from "@reservations/lib";
import { mutationOptions, queryOptions } from "@tanstack/react-query";

export const invitationQueries = {
  detail: (token) =>
    queryOptions({
      queryKey: ["invitation", token],
      queryFn: () => api.get(`/invitations/${token}`),
      enabled: Boolean(token),
    }),
};

// the review stats only count ratings
function invalidateReviews(client) {
  void client.invalidateQueries({
    queryKey: ["merchant"],
    predicate: ({ queryKey }) =>
      queryKey[2] === "reviews" && queryKey[4] !== "stats",
  });
}

function invalidateAvatar(client) {
  invalidateReviews(client);
  void client.invalidateQueries({ queryKey: authQueries.me().queryKey });
}

export const accountMutations = {
  signup: () =>
    mutationOptions({
      mutationFn: (user) => api.post("/auth/users", user),
    }),

  verifySignup: () =>
    mutationOptions({
      mutationFn: ({ signupToken, code }) =>
        api.post("/auth/users/verify", { signup_token: signupToken, code }),
      // verifying logs in, the cache can still hold logged out data
      onSuccess: (_data, _variables, _result, { client }) => client.clear(),
    }),

  resendSignupCode: () =>
    mutationOptions({
      mutationFn: (signupToken) =>
        api.post("/auth/users/verify/resend", { signup_token: signupToken }),
    }),

  forgotPassword: () =>
    mutationOptions({
      mutationFn: (email) => api.post("/auth/forgot-password", { email }),
    }),

  resetPassword: () =>
    mutationOptions({
      mutationFn: ({ token, password }) =>
        api.post("/auth/reset-password", { token, password }),
    }),

  // awaited, the profile page shown after saving reads "me"
  update: () =>
    mutationOptions({
      mutationFn: (user) => api.put("/users", user),
      onSuccess: (_data, _user, _result, { client }) => {
        invalidateReviews(client);
        return client.invalidateQueries({
          queryKey: authQueries.me().queryKey,
        });
      },
    }),

  changePassword: () =>
    mutationOptions({
      mutationFn: ({ oldPassword, newPassword }) =>
        api.put("/users/password", {
          old_password: oldPassword,
          new_password: newPassword,
        }),
    }),

  delete: () =>
    mutationOptions({
      mutationFn: () => api.delete("/users"),
      onSuccess: (_data, _variables, _result, { client }) => client.clear(),
    }),

  uploadAvatar: () =>
    mutationOptions({
      mutationFn: ({ file, crop }) => uploadImage("/users/avatar", file, crop),
      onSuccess: (_image, _variables, _result, { client }) =>
        invalidateAvatar(client),
    }),

  removeAvatar: () =>
    mutationOptions({
      mutationFn: () => api.delete("/users/avatar"),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateAvatar(client),
    }),

  acceptInvitation: () =>
    mutationOptions({
      mutationFn: (token) => api.post(`/invitations/${token}/accept`),
    }),

  declineInvitation: () =>
    mutationOptions({
      mutationFn: (token) => api.post(`/invitations/${token}/decline`),
    }),
};

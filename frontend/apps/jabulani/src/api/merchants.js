import { api, authQueries } from "@reservations/lib";
import { mutationOptions } from "@tanstack/react-query";

// a taken name fails with the taken url in the error's meta
export function checkMerchantUrl(merchantName) {
  return api.post("/merchants/check-url", { merchant_name: merchantName });
}

export const merchantMutations = {
  // Refetched, not invalidated: nothing on the signup page observes "me",
  // and the routes read the cached one when they load.
  create: () =>
    mutationOptions({
      mutationFn: ({ name, contactEmail }) =>
        api.post("/auth/merchants", {
          name,
          contact_email: contactEmail,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      onSuccess: (_data, _variables, _result, { client }) =>
        client.refetchQueries({ queryKey: authQueries.me().queryKey }),
    }),
};

import { api, authQueries } from "@reservations/lib";
import { mutationOptions } from "@tanstack/react-query";

// Not cached: it's checked as the name is typed. A taken name fails with the
// taken url in the error's meta.
export function checkMerchantUrl(merchantName) {
  return api.post("/merchants/check-url", { merchant_name: merchantName });
}

export const merchantMutations = {
  // "me" gets the new merchant. It's refetched, not invalidated: nothing on
  // the signup page uses it, so invalidating wouldn't refetch a cached one,
  // and the routes read the cached one when they load. Awaited, so it's fresh
  // before the next step.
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

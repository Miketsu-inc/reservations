import { api } from "@reservations/lib";

// Not cached: it's checked as the name is typed. A taken name fails with the
// taken url in the error's meta.
export function checkMerchantUrl(merchantName) {
  return api.post("/merchants/check-url", { merchant_name: merchantName });
}

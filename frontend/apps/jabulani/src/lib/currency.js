import { currencyQueries } from "@reservations/jabulani/api/currencies";
import { useQuery } from "@tanstack/react-query";

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });

export function currencyName(currencyCode) {
  return currencyNames.of(currencyCode);
}

export function useCurrencies() {
  const { data } = useQuery(currencyQueries.list());
  return data ?? [];
}

// "any" until the currencies load, so a valid price is never rejected
export function useCurrencyStep(currencyCode) {
  const currencies = useCurrencies();
  return currencies.find((c) => c.code === currencyCode)?.step ?? "any";
}

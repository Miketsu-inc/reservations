// Mirrors the currencies supported by the backend (pkg/currencyx)
export const CURRENCIES = {
  HUF: { name: "Hungarian forint", plural: "forints", decimals: 0 },
  EUR: { name: "euro", plural: "euros", decimals: 2 },
  USD: { name: "US dollar", plural: "US dollars", decimals: 2 },
  GBP: { name: "British pound", plural: "British pounds", decimals: 2 },
};

export function currencyStep(currencyCode) {
  const decimals = CURRENCIES[currencyCode]?.decimals ?? 2;
  return decimals === 0 ? "1" : `0.${"0".repeat(decimals - 1)}1`;
}

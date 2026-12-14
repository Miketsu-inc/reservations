import { JABULANI_URL, TANGO_URL } from "./constants";

export function getDisplayPrice(price, type) {
  if (type === "free") {
    return "Free";
  }

  if (type === "from") {
    return `from ${price}`;
  }

  return price;
}

export function getSafeRedirectUrl(value) {
  if (!value) return null;

  try {
    const target = new URL(value, window.location.origin);

    const allowedOrigins = new Set([
      new URL(JABULANI_URL).origin,
      new URL(TANGO_URL).origin,
    ]);

    return allowedOrigins.has(target.origin) ? target.href : null;
  } catch {
    return null;
  }
}

export function getAuthRedirectHref(redirectParam, fallbackHref) {
  const redirectUrl = getSafeRedirectUrl(redirectParam);
  if (!redirectUrl) return fallbackHref;

  const url = new URL(redirectUrl);
  return url.origin === window.location.origin
    ? url.pathname + url.search + url.hash
    : url.href;
}

export function getOauthHref(provider, redirectParam, fallbackHref) {
  const redirectUrl =
    getSafeRedirectUrl(redirectParam) ??
    new URL(fallbackHref, window.location.origin).href;

  return `/api/v1/auth/oauth/${provider}?${new URLSearchParams({
    redirect: redirectUrl,
  })}`;
}

export function formatShortName(person, fallbackName = "") {
  const lastInitial = person?.last_name ? ` ${person.last_name[0]}.` : "";

  return `${person?.first_name ?? ""}${lastInitial}`.trim() || fallbackName;
}

export function toAvatar(person, fallbackName = "") {
  person ??= {};
  const name = [person.first_name, person.last_name].filter(Boolean).join(" ");

  return {
    id: person.id,
    img: person.avatar_url,
    initials: `${person.first_name?.[0] ?? ""}${person.last_name?.[0] ?? ""}`,
    name: name || fallbackName,
  };
}

import { FacebookIcon, GoogleIcon } from "@reservations/assets";
import { getSafeRedirectUrl } from "@reservations/lib";
import { Link } from "@tanstack/react-router";

export function getAuthRedirectHref(redirectParam, fallbackHref) {
  const redirectUrl = getSafeRedirectUrl(redirectParam);
  if (!redirectUrl) return fallbackHref;

  const url = new URL(redirectUrl);
  return url.origin === window.location.origin
    ? url.pathname + url.search + url.hash
    : url.href;
}

function getOauthHref(provider, redirectParam, fallbackHref) {
  const redirectUrl =
    getSafeRedirectUrl(redirectParam) ??
    new URL(fallbackHref, window.location.origin).href;

  return `/api/v1/auth/oauth/${provider}?${new URLSearchParams({
    redirect: redirectUrl,
  })}`;
}

export function AuthTextLink({ link, styles = "", children }) {
  const className = `${styles} text-fg-primary focus-visible:outline-primary
    rounded font-medium hover:underline focus-visible:outline-2
    focus-visible:outline-offset-2`;

  if (link.href) {
    return (
      <a href={link.href} className={className}>
        {children}
      </a>
    );
  }

  return (
    <Link to={link.to} search={link.search} className={className}>
      {children}
    </Link>
  );
}

function OauthButton({ href, icon: ProviderIcon, label }) {
  return (
    <a
      href={href}
      className="border-border-strong bg-bg-input text-fg hover:bg-hover
        focus-visible:outline-primary shadow-card flex items-center
        justify-center gap-2.5 rounded-lg border py-2.5 text-sm font-medium
        transition-colors focus-visible:outline-2
        focus-visible:outline-offset-2"
    >
      <ProviderIcon styles="fill-fg size-4.5" />
      {label}
    </a>
  );
}

// Compact puts the buttons side by side with just the provider name, for
// forms that are already long
export function OauthButtons({
  redirect,
  fallbackHref,
  compact = false,
  dividerText = "or with email",
}) {
  return (
    <>
      <div
        className={compact ? "grid grid-cols-2 gap-3" : "flex flex-col gap-3"}
      >
        <OauthButton
          href={getOauthHref("google", redirect, fallbackHref)}
          icon={GoogleIcon}
          label={compact ? "Google" : "Continue with Google"}
        />
        <OauthButton
          href={getOauthHref("facebook", redirect, fallbackHref)}
          icon={FacebookIcon}
          label={compact ? "Facebook" : "Continue with Facebook"}
        />
      </div>

      <div className="my-6 flex items-center gap-3">
        <hr className="border-border flex-1" />
        <span className="text-fg-muted text-xs">{dividerText}</span>
        <hr className="border-border flex-1" />
      </div>
    </>
  );
}

export function FieldError({ id, message }) {
  if (!message) return null;

  return (
    <p
      id={id}
      className="text-fg-danger mt-1.5 flex items-center gap-1.5 text-sm"
    >
      {message}
    </p>
  );
}

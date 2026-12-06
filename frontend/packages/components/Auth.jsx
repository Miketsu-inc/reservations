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

const OAUTH_PROVIDERS = {
  google: { name: "Google", icon: GoogleIcon },
  facebook: { name: "Facebook", icon: FacebookIcon },
};

export function OauthButton({ provider, redirect, fallbackHref, compact }) {
  const { name, icon: ProviderIcon } = OAUTH_PROVIDERS[provider];

  return (
    <a
      href={getOauthHref(provider, redirect, fallbackHref)}
      className="border-border-strong bg-bg-input text-fg hover:bg-hover
        focus-visible:outline-primary shadow-card flex items-center
        justify-center gap-2.5 rounded-lg border py-2.5 text-sm font-medium
        transition-colors focus-visible:outline-2
        focus-visible:outline-offset-2"
    >
      <ProviderIcon styles="fill-fg size-4.5" />
      {compact ? name : `Continue with ${name}`}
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
        {Object.keys(OAUTH_PROVIDERS).map((provider) => (
          <OauthButton
            key={provider}
            provider={provider}
            redirect={redirect}
            fallbackHref={fallbackHref}
            compact={compact}
          />
        ))}
      </div>

      <div className="my-6 flex items-center gap-3">
        <hr className="border-border flex-1" />
        <span className="text-fg-muted text-xs">{dividerText}</span>
        <hr className="border-border flex-1" />
      </div>
    </>
  );
}

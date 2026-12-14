import { FacebookIcon, GoogleIcon } from "@reservations/assets";
import { getOauthHref } from "@reservations/lib";

const PROVIDER_ICONS = {
  google: GoogleIcon,
  facebook: FacebookIcon,
};

export default function OauthButton({
  provider,
  redirect,
  fallbackHref,
  children,
}) {
  const ProviderIcon = PROVIDER_ICONS[provider];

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
      {children}
    </a>
  );
}

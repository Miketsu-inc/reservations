import { AuthTextLink } from "@reservations/components";
import { JABULANI_URL } from "@reservations/lib";
import { Link } from "@tanstack/react-router";
import bookingsPreviewDark from "../../../assets/bookings-preview-dark.webp";
import bookingsPreviewLight from "../../../assets/bookings-preview-light.webp";

function HomeLink({ styles = "" }) {
  return (
    <Link
      to="/"
      className={`${styles} focus-visible:outline-primary w-fit rounded-lg
        font-semibold focus-visible:outline-2 focus-visible:outline-offset-4`}
    >
      Reservations
    </Link>
  );
}

export default function SignupLayout({ children }) {
  return (
    <div className="bg-bg-raised flex min-h-dvh">
      <aside
        className="sticky top-0 hidden h-dvh flex-col overflow-hidden px-14 pt-8
          text-white xl:flex xl:w-[max(42%,38rem)] xl:max-w-3xl"
        style={{
          background:
            "radial-gradient(120% 80% at 100% 0%, oklch(0.42 0.17 279) 0%, transparent 55%), radial-gradient(90% 60% at 0% 100%, oklch(0.34 0.15 279) 0%, transparent 60%), oklch(0.2 0.07 280)",
        }}
      >
        <HomeLink styles="text-white focus-visible:outline-white" />
        {/* the text is pinned to the preview rather than the top, so the gap
            between them stays the same at any screen height */}
        <div className="mt-auto pb-12">
          <p
            className="max-w-md text-5xl leading-[1.05] font-semibold
              tracking-tight"
          >
            Every booking, in one place.
          </p>
          <p className="mt-4 max-w-sm text-lg text-white/70">
            See what's coming up, cancel when plans change and book again in a
            tap.
          </p>
        </div>
        {/* the screenshots are shown at their real size, scaling them made
            the text blurry and oversized on wide screens. Lazy loading skips
            the hidden one, and both on screens without the panel */}
        <div
          className="h-[min(49%,27rem)] min-h-72 w-fit shrink-0 overflow-hidden
            rounded-t-2xl shadow-[0_30px_60px_-20px_rgb(5_3_30/0.6)] ring-1
            ring-white/10"
        >
          <img
            src={bookingsPreviewLight}
            alt=""
            width={493}
            height={495}
            loading="lazy"
            className="max-w-none dark:hidden"
          />
          <img
            src={bookingsPreviewDark}
            alt=""
            width={493}
            height={495}
            loading="lazy"
            className="hidden max-w-none dark:block"
          />
        </div>
      </aside>

      <main className="flex flex-1 flex-col px-6 py-6 sm:px-10 sm:py-8">
        <HomeLink styles="xl:hidden" />
        <div
          className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center
            py-12"
        >
          {children}
        </div>
        <p className="text-fg-muted text-center text-sm">
          Have a business?{" "}
          <AuthTextLink link={{ href: `${JABULANI_URL}/signup` }}>
            Register a business profile
          </AuthTextLink>
        </p>
      </main>
    </div>
  );
}

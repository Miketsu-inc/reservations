import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { useAuth } from "@reservations/jabulani/lib";
import { TANGO_URL } from "@reservations/lib";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

const STEP_STYLES = `flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm
  whitespace-nowrap transition-colors`;

// a strip for new businesses that disappears once every step is done
export default function SetupChecklist({ merchantId }) {
  const { merchantUrlName } = useAuth();
  const { data } = useQuery(dashboardQueries.setup(merchantId));

  if (!data) {
    return null;
  }

  const steps = [
    {
      done: data.has_services,
      label: "Add your services",
      to: "/services/new",
    },
    {
      done: data.has_business_hours,
      label: "Set business hours",
      to: "/settings/business-hours",
    },
    { done: data.has_team, label: "Invite your team", to: "/team/invitations" },
    {
      done: data.has_bookings,
      label: "Share your booking page",
      href: `${TANGO_URL}/m/${merchantUrlName}`,
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;

  if (doneCount === steps.length) {
    return null;
  }

  return (
    <section
      aria-label="Get set up"
      className="bg-bg-raised border-border shadow-card flex shrink-0 flex-col
        gap-3 rounded-xl border px-5 py-3.5 lg:flex-row lg:items-center
        lg:gap-6"
    >
      <div className="shrink-0">
        <h2 className="text-sm font-medium">Get set up</h2>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="bg-bg-sunken h-1.5 w-28 overflow-hidden rounded-full">
            <div
              className="bg-primary h-full rounded-full"
              style={{ width: `${(doneCount / steps.length) * 100}%` }}
            />
          </div>
          <span className="text-fg-muted text-xs tabular-nums">
            {doneCount} of {steps.length} done
          </span>
        </div>
      </div>
      <ol className="flex flex-wrap gap-1.5 lg:ml-auto">
        {steps.map((step, i) => {
          const marker = step.done ? (
            <span
              className="bg-primary text-fg-on-primary flex size-5 shrink-0
                items-center justify-center rounded-full"
            >
              <Icon icon={Tick02Icon} styles="size-3.5" />
            </span>
          ) : (
            <span
              className="border-border-strong text-fg-muted flex size-5 shrink-0
                items-center justify-center rounded-full border text-[11px]
                tabular-nums"
            >
              {i + 1}
            </span>
          );

          if (step.done) {
            return (
              <li key={step.label} className={`${STEP_STYLES} text-fg-muted`}>
                {marker}
                <span className="line-through decoration-1">{step.label}</span>
              </li>
            );
          }

          const styles = `${STEP_STYLES} border-border hover:bg-hover border
            font-medium`;
          return (
            <li key={step.label}>
              {step.href ? (
                <a
                  href={step.href}
                  target="_blank"
                  rel="noreferrer"
                  className={styles}
                >
                  {marker}
                  {step.label}
                </a>
              ) : (
                <Link to={step.to} className={styles}>
                  {marker}
                  {step.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

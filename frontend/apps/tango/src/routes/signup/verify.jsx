import { getAuthRedirectHref } from "@reservations/components";
import {
  createFileRoute,
  redirect,
  useLocation,
  useRouter,
} from "@tanstack/react-router";
import VerifyEmailForm from "./-components/VerifyEmailForm";
import { FALLBACK_HREF, useSignup } from "./-context";

export const Route = createFileRoute("/signup/verify")({
  // the pending signup is only in the history entry the form navigated to
  beforeLoad: ({ location, search }) => {
    if (!location.state?.signup) {
      throw redirect({ to: "/signup", search, replace: true });
    }
  },
  component: VerifyPage,
});

function VerifyPage() {
  const { redirect: redirectParam } = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const { setNotice } = useSignup();
  const pendingSignup = useLocation({
    select: (location) => location.state?.signup,
  });

  if (!pendingSignup) return null;

  return (
    <VerifyEmailForm
      key={pendingSignup.token}
      pendingSignup={pendingSignup}
      redirect={redirectParam}
      fallbackHref={FALLBACK_HREF}
      onVerified={() =>
        navigate({
          href: getAuthRedirectHref(redirectParam, FALLBACK_HREF),
          replace: true,
        })
      }
      // the form is always the entry before this one
      onRestart={(reason) => {
        setNotice(reason);
        router.history.back();
      }}
    />
  );
}

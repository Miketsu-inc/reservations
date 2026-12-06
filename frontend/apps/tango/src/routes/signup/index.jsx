import {
  getAuthRedirectHref,
  redirectIfLoggedIn,
} from "@reservations/components";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import SignupForm from "./-components/SignupForm";
import SignupLayout from "./-components/SignupLayout";
import VerifyEmailForm from "./-components/VerifyEmailForm";

const FALLBACK_HREF = "/";

const emptyValues = {
  firstName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
  password: "",
};

export const Route = createFileRoute("/signup/")({
  validateSearch: (search) => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  beforeLoad: redirectIfLoggedIn(FALLBACK_HREF),
  component: SignupPage,
});

function SignupPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  // Kept outside of the forms so going back from verification doesn't wipe
  // what the user already typed
  const [values, setValues] = useState(emptyValues);
  const [pendingSignup, setPendingSignup] = useState();
  const [restartReason, setRestartReason] = useState();

  function handleValueChange({ name, value }) {
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  function handleCodeSent(signupToken, email) {
    setRestartReason();
    setPendingSignup({ token: signupToken, email, sentAt: Date.now() });
  }

  function handleRestart({ reason } = {}) {
    setPendingSignup();
    setRestartReason(reason);
  }

  function handleVerified() {
    navigate({
      href: getAuthRedirectHref(redirect, FALLBACK_HREF),
      replace: true,
    });
  }

  return (
    <SignupLayout>
      {pendingSignup ? (
        <VerifyEmailForm
          key={pendingSignup.token}
          pendingSignup={pendingSignup}
          redirect={redirect}
          fallbackHref={FALLBACK_HREF}
          onResent={(sentAt) =>
            setPendingSignup((prev) => ({ ...prev, sentAt }))
          }
          onVerified={handleVerified}
          onRestart={handleRestart}
        />
      ) : (
        <SignupForm
          values={values}
          onValueChange={handleValueChange}
          notice={restartReason}
          redirect={redirect}
          fallbackHref={FALLBACK_HREF}
          onCodeSent={handleCodeSent}
        />
      )}
    </SignupLayout>
  );
}

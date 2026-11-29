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
  // Errors the verification step sends back, they stay until the field is
  // edited
  const [fieldErrors, setFieldErrors] = useState({});
  const [pendingSignup, setPendingSignup] = useState();
  const [restartReason, setRestartReason] = useState();

  function handleValueChange({ name, value }) {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors(({ [name]: _, ...rest }) => rest);
    }
  }

  function handleCodeSent(signupToken, email) {
    setRestartReason();
    setPendingSignup({ token: signupToken, email, sentAt: Date.now() });
  }

  function handleRestart({ reason, fieldErrors: errors } = {}) {
    setPendingSignup();
    setRestartReason(reason);
    if (errors) setFieldErrors(errors);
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
          fieldErrors={fieldErrors}
          notice={restartReason}
          redirect={redirect}
          fallbackHref={FALLBACK_HREF}
          onCodeSent={handleCodeSent}
        />
      )}
    </SignupLayout>
  );
}

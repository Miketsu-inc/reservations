import { createFileRoute } from "@tanstack/react-router";
import SignupForm from "./-components/SignupForm";
import { FALLBACK_HREF, useSignup } from "./-context";

export const Route = createFileRoute("/signup/")({
  component: SignupPage,
});

function SignupPage() {
  const { redirect } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { values, setValues, notice, setNotice } = useSignup();

  function handleCodeSent(token, email, resendInSeconds) {
    setNotice();
    navigate({
      to: "/signup/verify",
      search: { redirect },
      // in the history entry instead of the url, so it survives a reload
      // without ending up in logs or shared links
      state: {
        signup: {
          token,
          email,
          resendAt: Date.now() + resendInSeconds * 1000,
        },
      },
    });
  }

  return (
    <SignupForm
      values={values}
      onValueChange={({ name, value }) =>
        setValues((prev) => ({ ...prev, [name]: value }))
      }
      notice={notice}
      redirect={redirect}
      fallbackHref={FALLBACK_HREF}
      onCodeSent={handleCodeSent}
    />
  );
}

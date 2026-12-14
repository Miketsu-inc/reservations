import { redirectIfLoggedIn } from "@reservations/components";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import SignupLayout from "./-components/SignupLayout";
import { FALLBACK_HREF, SignupContext } from "./-components/SignupContext";

const emptyValues = {
  firstName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
  password: "",
};

export const Route = createFileRoute("/signup")({
  validateSearch: (search) => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  beforeLoad: redirectIfLoggedIn(FALLBACK_HREF),
  component: SignupRoute,
});

function SignupRoute() {
  const [values, setValues] = useState(emptyValues);
  const [notice, setNotice] = useState();

  return (
    <SignupContext value={{ values, setValues, notice, setNotice }}>
      <SignupLayout>
        <Outlet />
      </SignupLayout>
    </SignupContext>
  );
}

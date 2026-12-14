import { Button, Form, Input, ServerError } from "@reservations/components";
import {
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@reservations/lib";
import { accountMutations } from "@reservations/tango/api/account";
import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import OauthButton from "./OauthButton";

const SERVER_ERRORS = {
  verification_code_cooldown: {
    message:
      "We just sent a code to this email. Wait a minute, then try again.",
  },
  too_many_verification_codes: {
    message: "Too many codes were requested for this email. Try again later.",
  },
  rate_limited: {
    message: "Too many attempts. Wait a few minutes, then try again.",
  },
};

function requireName(message) {
  return (value) => (value.trim() ? undefined : message);
}

function LegalLink({ href, children }) {
  return (
    <a
      href={href}
      className="text-fg focus-visible:outline-primary rounded underline
        underline-offset-2 focus-visible:outline-2
        focus-visible:outline-offset-2"
    >
      {children}
    </a>
  );
}

export default function SignupForm({
  values,
  onValueChange,
  notice,
  redirect,
  fallbackHref,
  onCodeSent,
}) {
  const signup = useMutation(accountMutations.signup());
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  function handleCapsLock(e) {
    setIsCapsLockOn(e.getModifierState?.("CapsLock") ?? false);
  }

  async function handleSubmit(formValues) {
    const data = await signup.mutateAsync({
      first_name: formValues.firstName,
      last_name: formValues.lastName,
      email: formValues.email,
      phone_number: formValues.phoneNumber,
      password: formValues.password,
    });

    onCodeSent(data.signup_token, formValues.email, data.resend_in_seconds);
  }

  function fieldProps(name) {
    return {
      name,
      value: values[name],
      inputData: onValueChange,
    };
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        Create your account
      </h1>
      <p className="text-fg-muted mt-2">
        Already have an account?{" "}
        <Link
          to="/login"
          search={{ redirect }}
          className="text-fg-primary focus-visible:outline-primary rounded
            font-semibold hover:underline focus-visible:outline-2
            focus-visible:outline-offset-2"
        >
          Log in
        </Link>
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3">
        <OauthButton
          provider="google"
          redirect={redirect}
          fallbackHref={fallbackHref}
        >
          Google
        </OauthButton>
        <OauthButton
          provider="facebook"
          redirect={redirect}
          fallbackHref={fallbackHref}
        >
          Facebook
        </OauthButton>
      </div>

      <div className="my-6 flex items-center gap-3">
        <hr className="border-border flex-1" />
        <span className="text-fg-muted text-xs">or sign up with email</span>
        <hr className="border-border flex-1" />
      </div>

      <Form
        onSubmit={handleSubmit}
        serverErrors={SERVER_ERRORS}
        className="flex flex-col gap-5"
        aria-label="Sign up with email"
      >
        <ServerError error={notice} />

        <div className="grid grid-cols-2 gap-3">
          <Input
            {...fieldProps("firstName")}
            type="text"
            labelText="First name"
            autoComplete="given-name"
            maxLength={MAX_NAME_LENGTH}
            validate={requireName("Enter your first name")}
            styles="leading-11! md:leading-10!"
          />
          <Input
            {...fieldProps("lastName")}
            type="text"
            labelText="Last name"
            autoComplete="family-name"
            maxLength={MAX_NAME_LENGTH}
            validate={requireName("Enter your last name")}
            styles="leading-11! md:leading-10!"
          />
        </div>

        <Input
          {...fieldProps("email")}
          type="email"
          labelText="Email"
          autoComplete="email"
          maxLength={MAX_EMAIL_LENGTH}
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          styles="leading-11! md:leading-10!"
        />

        <Input
          {...fieldProps("phoneNumber")}
          type="tel"
          labelText="Phone number"
          autoComplete="tel"
          styles="leading-11! md:leading-10!"
        />

        <div>
          <Input
            {...fieldProps("password")}
            type="password"
            labelText="Password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            aria-describedby={isCapsLockOn ? "signup-capslock" : undefined}
            onKeyDown={handleCapsLock}
            onKeyUp={handleCapsLock}
            onBlur={() => setIsCapsLockOn(false)}
            styles="leading-11! md:leading-10!"
          />
          {isCapsLockOn && (
            <p id="signup-capslock" className="text-fg-warning mt-1.5 text-sm">
              Caps Lock is on
            </p>
          )}
        </div>

        <Button
          variant="primary"
          type="submit"
          styles="mt-1 py-2.5 font-medium"
          buttonText="Create account"
        />
      </Form>

      {/* TODO: point these at the real pages once they exist */}
      <p className="text-fg-muted mt-4 text-center text-xs">
        By creating an account you agree to the{" "}
        <LegalLink href="#">Terms of Service</LegalLink> and{" "}
        <LegalLink href="#">Privacy Policy</LegalLink>.
      </p>
    </>
  );
}

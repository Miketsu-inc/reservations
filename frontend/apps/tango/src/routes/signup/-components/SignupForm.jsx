import {
  AuthTextLink,
  Button,
  Form,
  Input,
  OauthButtons,
  ServerError,
} from "@reservations/components";
import {
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@reservations/lib";
import { useState } from "react";
import { EMAIL_TAKEN_ERROR, PHONE_TAKEN_ERROR, postSignup } from "../-api";

const legalLinkClassName = `text-fg focus-visible:outline-primary rounded
  underline underline-offset-2 focus-visible:outline-2
  focus-visible:outline-offset-2`;

const SERVER_ERRORS = {
  email_not_unique: { field: "email", message: EMAIL_TAKEN_ERROR },
  phone_number_not_unique: { field: "phoneNumber", message: PHONE_TAKEN_ERROR },
  verification_code_cooldown: {
    message:
      "We just sent a code to this email. Wait a minute, then try again.",
  },
  too_many_verification_codes: {
    message:
      "Too many codes were requested for this email. Try again in an hour.",
  },
};

function requireName(message) {
  return (value) => (value.trim() ? undefined : message);
}

export default function SignupForm({
  values,
  onValueChange,
  fieldErrors,
  notice,
  redirect,
  fallbackHref,
  onCodeSent,
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  function handleCapsLock(e) {
    setIsCapsLockOn(e.getModifierState?.("CapsLock") ?? false);
  }

  async function handleSubmit(formValues) {
    setIsLoading(true);

    const { ok, data, error } = await postSignup("", {
      first_name: formValues.firstName,
      last_name: formValues.lastName,
      email: formValues.email,
      phone_number: formValues.phoneNumber,
      password: formValues.password,
    });

    setIsLoading(false);

    if (!ok) throw error;

    onCodeSent(data.signup_token, formValues.email);
  }

  function fieldProps(name) {
    return {
      name,
      value: values[name],
      inputData: onValueChange,
      error: fieldErrors[name],
    };
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        Create your account
      </h1>
      <p className="text-fg-muted mt-2">
        Already have an account?{" "}
        <AuthTextLink
          link={{ to: "/login", search: { redirect } }}
          styles="font-semibold"
        >
          Log in
        </AuthTextLink>
      </p>

      <div className="mt-8">
        <OauthButtons
          redirect={redirect}
          fallbackHref={fallbackHref}
          compact
          dividerText="or sign up with email"
        />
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
          buttonText={isLoading ? "Creating account" : "Create account"}
          isLoading={isLoading}
        />
      </Form>

      {/* TODO: point these at the real pages once they exist */}
      <p className="text-fg-muted mt-4 text-center text-xs">
        By creating an account you agree to the{" "}
        <a href="#" className={legalLinkClassName}>
          Terms of Service
        </a>{" "}
        and{" "}
        <a href="#" className={legalLinkClassName}>
          Privacy Policy
        </a>
        .
      </p>
    </>
  );
}

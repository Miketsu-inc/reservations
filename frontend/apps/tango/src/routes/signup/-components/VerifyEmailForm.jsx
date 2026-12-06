import { Mail01Icon, UserCheck01Icon } from "@hugeicons/core-free-icons";
import {
  AuthTextLink,
  Button,
  Form,
  Icon,
  OauthButton,
} from "@reservations/components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { postSignup, RESEND_COOLDOWN_SECONDS } from "../-api";
import CodeInput from "./CodeInput";

const CODE_LENGTH = 6;
const EXPIRED_MESSAGE =
  "Your code expired. Create your account again to get a new one.";

const SERVER_ERRORS = {
  invalid_verification_code: {
    field: "code",
    message: "That code isn't right. Check the email and try again.",
  },
  too_many_verification_attempts: {
    field: "code",
    message: "Too many incorrect codes. Send a new code to try again.",
  },
};

function validateCode(value) {
  if (value.length !== CODE_LENGTH) {
    return `Enter the ${CODE_LENGTH}-digit code from the email`;
  }
}

function secondsLeft(sentAt, now) {
  const elapsed = Math.floor((now - sentAt) / 1000);
  return Math.min(
    Math.max(RESEND_COOLDOWN_SECONDS - elapsed, 0),
    RESEND_COOLDOWN_SECONDS
  );
}

function formatSeconds(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function shake(element) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  element?.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-5px)" },
      { transform: "translateX(5px)" },
      { transform: "translateX(-5px)" },
      { transform: "translateX(5px)" },
      { transform: "translateX(0)" },
    ],
    { duration: 320, easing: "ease-in-out" }
  );
}

export default function VerifyEmailForm({
  pendingSignup,
  redirect,
  fallbackHref,
  onResent,
  onVerified,
  onRestart,
}) {
  const codeRef = useRef();
  const codeFieldRef = useRef();
  const [code, setCode] = useState("");
  const [resendStatus, setResendStatus] = useState();
  const [isResending, setIsResending] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [existingAccount, setExistingAccount] = useState();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const cooldown = secondsLeft(pendingSignup.sentAt, now);

  async function verify(values) {
    setResendStatus();

    const { ok, error } = await postSignup("/verify", {
      signup_token: pendingSignup.token,
      code: values.code,
    });

    if (ok) {
      // the redirect can be a full page load, the button keeps loading until then
      setIsRedirecting(true);
      onVerified();
      return;
    }

    switch (error.code) {
      case "signup_expired":
        onRestart({ reason: EXPIRED_MESSAGE });
        break;
      case "email_not_unique":
        setExistingAccount({ provider: error.meta?.auth_provider });
        break;
      default:
        throw error;
    }
  }

  async function resend() {
    if (isResending || cooldown > 0) return;

    setIsResending(true);
    setResendStatus();

    const { ok, error } = await postSignup("/verify/resend", {
      signup_token: pendingSignup.token,
    });

    setIsResending(false);

    if (ok) {
      setCode("");
      setResendStatus({
        message: `We sent a new code to ${pendingSignup.email}.`,
      });
      onResent(Date.now());
      codeRef.current?.focus();
      return;
    }

    switch (error.code) {
      case "verification_code_cooldown":
        onResent(Date.now());
        break;
      case "too_many_verification_codes":
        setResendStatus({
          isError: true,
          message:
            "Too many codes were requested for this email. Try again in an hour.",
        });
        break;
      case "signup_expired":
        onRestart({ reason: EXPIRED_MESSAGE });
        break;
      default:
        setResendStatus({ isError: true, message: error.message });
    }
  }

  if (existingAccount) {
    return (
      <AccountExists
        email={pendingSignup.email}
        provider={existingAccount.provider}
        redirect={redirect}
        fallbackHref={fallbackHref}
        onRestart={onRestart}
      />
    );
  }

  return (
    <>
      <StepIcon icon={Mail01Icon} />
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Check your email
      </h1>
      <p className="text-fg-muted mt-2">
        Enter the {CODE_LENGTH}-digit code we sent to{" "}
        <span className="text-fg font-medium break-all">
          {pendingSignup.email}
        </span>
        . The code expires in 10 minutes.
      </p>

      {/* a new code starts a fresh form, so errors about the old one go away */}
      <Form
        key={pendingSignup.sentAt}
        onSubmit={verify}
        onInvalid={() => {
          setCode("");
          shake(codeFieldRef.current);
        }}
        serverErrors={SERVER_ERRORS}
        className="mt-8 flex flex-col gap-5"
        aria-label="Verify your email"
      >
        <div ref={codeFieldRef}>
          <label htmlFor="signup-code" className="sr-only">
            Verification code
          </label>
          <CodeInput
            id="signup-code"
            name="code"
            inputRef={codeRef}
            autoFocus
            length={CODE_LENGTH}
            value={code}
            onChange={setCode}
            onComplete={() => codeRef.current?.form.requestSubmit()}
            validate={validateCode}
          />
        </div>

        <Button
          variant="primary"
          type="submit"
          styles="py-2.5 font-medium"
          buttonText="Verify email"
          isLoading={isRedirecting}
        />
      </Form>

      <div className="mt-8 flex flex-col items-center gap-2 text-sm">
        <p className="text-fg-muted">
          Didn't get the code?{" "}
          {cooldown > 0 ? (
            <span className="tabular-nums">
              Send a new one in {formatSeconds(cooldown)}
            </span>
          ) : (
            <button
              type="button"
              onClick={resend}
              disabled={isResending}
              className="text-fg-primary focus-visible:outline-primary
                cursor-pointer rounded font-medium hover:underline
                focus-visible:outline-2 focus-visible:outline-offset-2
                disabled:cursor-wait disabled:opacity-50"
            >
              {isResending ? "Sending" : "Send a new code"}
            </button>
          )}
        </p>
        <p
          role="status"
          className={`${resendStatus?.isError ? "text-fg-danger" : "text-fg-success"}
            empty:hidden`}
        >
          {resendStatus?.message}
        </p>
        <DifferentEmailButton onClick={() => onRestart()} />
      </div>
    </>
  );
}

function AccountExists({ email, provider, redirect, fallbackHref, onRestart }) {
  const providerName =
    provider && provider[0].toUpperCase() + provider.slice(1);

  return (
    <>
      <StepIcon icon={UserCheck01Icon} />
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        You already have an account
      </h1>
      <p className="text-fg-muted mt-2">
        <span className="text-fg font-medium break-all">{email}</span> is
        already registered
        {provider
          ? ` with ${providerName}. Continue with ${providerName} to log in.`
          : ". Log in to continue, nothing new was created."}
      </p>

      {provider ? (
        <div className="mt-8 flex flex-col">
          <OauthButton
            provider={provider}
            redirect={redirect}
            fallbackHref={fallbackHref}
          />
        </div>
      ) : (
        <Link
          to="/login"
          search={{ redirect, email }}
          className="bg-primary text-fg-on-primary shadow-card
            hover:bg-primary-hover active:bg-primary-active
            focus-visible:outline-primary mt-8 flex items-center justify-center
            rounded-lg py-2.5 font-medium focus-visible:outline-2
            focus-visible:outline-offset-2"
        >
          Log in
        </Link>
      )}

      <div className="mt-8 flex flex-col items-center gap-2 text-sm">
        {!provider && (
          <p className="text-fg-muted">
            Don't remember your password?{" "}
            <AuthTextLink link={{ to: "/forgot-password", search: { email } }}>
              Reset it
            </AuthTextLink>
          </p>
        )}
        <DifferentEmailButton onClick={() => onRestart()} />
      </div>
    </>
  );
}

function StepIcon({ icon }) {
  return (
    <span
      className="bg-primary-subtle text-fg-primary flex size-12 items-center
        justify-center rounded-xl"
    >
      <Icon icon={icon} styles="size-6" aria-hidden="true" />
    </span>
  );
}

function DifferentEmailButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-fg-muted hover:text-fg focus-visible:outline-primary
        cursor-pointer rounded underline-offset-2 hover:underline
        focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      Use a different email
    </button>
  );
}

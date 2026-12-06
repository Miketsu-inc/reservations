import {
  AuthTextLink,
  Button,
  Form,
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
      <h1 className="text-3xl font-semibold tracking-tight">
        Check your email
      </h1>
      <p className="text-fg-muted mt-2">
        Enter the {CODE_LENGTH}-digit code we sent to
      </p>
      <EmailLine email={pendingSignup.email} onChange={() => onRestart()} />

      {/* a new code starts a fresh form, so errors about the old one go away */}
      <Form
        key={pendingSignup.sentAt}
        onSubmit={verify}
        onInvalid={() => {
          setCode("");
          shake(codeFieldRef.current);
        }}
        serverErrors={SERVER_ERRORS}
        className="mt-6 flex flex-col gap-4"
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

      <p className="text-fg-muted mt-4 text-sm">
        Didn't get it?{" "}
        {cooldown > 0 ? (
          <span className="tabular-nums">
            Send a new code in {formatSeconds(cooldown)}
          </span>
        ) : (
          <TextButton onClick={resend} disabled={isResending}>
            {isResending ? "Sending" : "Send a new code"}
          </TextButton>
        )}
      </p>
      <p
        role="status"
        className={`${resendStatus?.isError ? "text-fg-danger" : "text-fg-success"}
          mt-1 text-sm empty:hidden`}
      >
        {resendStatus?.message}
      </p>
    </>
  );
}

function AccountExists({ email, provider, redirect, fallbackHref, onRestart }) {
  const providerName =
    provider && provider[0].toUpperCase() + provider.slice(1);

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        You already have an account
      </h1>
      <p className="text-fg-muted mt-2">
        {provider
          ? `This email is registered with ${providerName}. Continue with ${providerName} to log in.`
          : "This email is already registered. Log in to continue, nothing new was created."}
      </p>
      <EmailLine email={email} onChange={() => onRestart()} />

      {provider ? (
        <div className="mt-6 flex flex-col">
          <OauthButton
            provider={provider}
            redirect={redirect}
            fallbackHref={fallbackHref}
          />
        </div>
      ) : (
        <>
          <Link
            to="/login"
            search={{ redirect, email }}
            className="bg-primary text-fg-on-primary shadow-card
              hover:bg-primary-hover active:bg-primary-active
              focus-visible:outline-primary mt-6 flex items-center
              justify-center rounded-lg py-2.5 font-medium
              focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Log in
          </Link>
          <p className="text-fg-muted mt-4 text-sm">
            Don't remember your password?{" "}
            <AuthTextLink link={{ to: "/forgot-password", search: { email } }}>
              Reset it
            </AuthTextLink>
          </p>
        </>
      )}
    </>
  );
}

// The address gets a line of its own so it only wraps when it's longer than
// the whole line, never halfway through a sentence
function EmailLine({ email, onChange }) {
  return (
    <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
      <span className="text-fg font-medium [overflow-wrap:anywhere]">
        {email}
      </span>
      <TextButton onClick={onChange}>Change</TextButton>
    </p>
  );
}

function TextButton({ onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="text-fg-primary focus-visible:outline-primary cursor-pointer
        rounded font-medium hover:underline focus-visible:outline-2
        focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-50"
    >
      {children}
    </button>
  );
}

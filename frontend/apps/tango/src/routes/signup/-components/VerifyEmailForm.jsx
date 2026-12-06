import { Mail01Icon, UserCheck01Icon } from "@hugeicons/core-free-icons";
import {
  AuthTextLink,
  Button,
  FieldError,
  Icon,
  ServerError,
} from "@reservations/components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { postSignup, RESEND_COOLDOWN_SECONDS } from "../-api";
import CodeInput from "./CodeInput";

const CODE_LENGTH = 6;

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

export default function VerifyEmailForm({
  pendingSignup,
  redirect,
  onResent,
  onVerified,
  onRestart,
}) {
  const codeRef = useRef();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState();
  const [serverError, setServerError] = useState();
  const [resendStatus, setResendStatus] = useState();
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [hasAccount, setHasAccount] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  // Changing the key replays the shake animation on every wrong code
  const [attempt, setAttempt] = useState(0);

  // Runs after a render so the input is enabled again after a failed verify
  useEffect(() => {
    codeRef.current?.focus();
  }, [attempt]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const cooldown = secondsLeft(pendingSignup.sentAt, now);

  function rejectCode(message) {
    setCodeError(message);
    setCode("");
    setAttempt((prev) => prev + 1);
  }

  async function verify(submittedCode) {
    if (isVerifying) return;

    if (submittedCode.length !== CODE_LENGTH) {
      rejectCode(`Enter the ${CODE_LENGTH}-digit code from the email`);
      return;
    }

    setIsVerifying(true);
    setCodeError();
    setServerError();
    setResendStatus();

    const { ok, error } = await postSignup("/verify", {
      signup_token: pendingSignup.token,
      code: submittedCode,
    });

    if (ok) {
      // Loading isn't reset on success, the redirect can be a full page load
      onVerified();
      return;
    }

    setIsVerifying(false);

    switch (error.code) {
      case "invalid_verification_code":
        rejectCode("That code isn't right. Check the email and try again.");
        break;
      case "too_many_verification_attempts":
        setCode("");
        setAttempt((prev) => prev + 1);
        setServerError(
          "Too many incorrect codes. Send a new code to try again."
        );
        break;
      case "signup_expired":
        onRestart({
          reason:
            "Your code expired. Create your account again to get a new one.",
        });
        break;
      case "email_not_unique":
        setHasAccount(true);
        break;
      default:
        setServerError(error.message);
    }
  }

  async function resend() {
    if (isResending || cooldown > 0) return;

    setIsResending(true);
    setServerError();
    setResendStatus();

    const { ok, error } = await postSignup("/verify/resend", {
      signup_token: pendingSignup.token,
    });

    setIsResending(false);

    if (ok) {
      setCode("");
      setCodeError();
      setResendStatus(`We sent a new code to ${pendingSignup.email}.`);
      onResent(Date.now());
      codeRef.current?.focus();
      return;
    }

    switch (error.code) {
      case "verification_code_cooldown":
        onResent(Date.now());
        break;
      case "too_many_verification_codes":
        setServerError(
          "Too many codes were requested for this email. Try again in an hour."
        );
        break;
      case "signup_expired":
        onRestart({
          reason:
            "Your code expired. Create your account again to get a new one.",
        });
        break;
      default:
        setServerError(error.message);
    }
  }

  if (hasAccount) {
    return (
      <AccountExists
        email={pendingSignup.email}
        redirect={redirect}
        onRestart={onRestart}
      />
    );
  }

  return (
    <>
      <span
        className="bg-primary-subtle text-fg-primary flex size-12 items-center
          justify-center rounded-xl"
      >
        <Icon icon={Mail01Icon} styles="size-6" aria-hidden="true" />
      </span>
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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify(code);
        }}
        noValidate
        className="mt-8 flex flex-col gap-5"
        aria-label="Verify your email"
      >
        <ServerError error={serverError} />

        <div>
          <label htmlFor="signup-code" className="sr-only">
            Verification code
          </label>
          <div
            key={attempt}
            className={attempt > 0 ? "motion-safe:animate-shake" : undefined}
          >
            <CodeInput
              id="signup-code"
              inputRef={codeRef}
              length={CODE_LENGTH}
              value={code}
              onChange={(value) => {
                setCode(value);
                if (value) setCodeError();
              }}
              onComplete={verify}
              disabled={isVerifying}
              isInvalid={!!codeError}
              aria-describedby={codeError ? "signup-code-error" : undefined}
            />
          </div>
          <FieldError id="signup-code-error" message={codeError} />
        </div>

        <Button
          variant="primary"
          type="submit"
          styles="py-2.5 font-medium"
          buttonText={isVerifying ? "Verifying" : "Verify email"}
          isLoading={isVerifying}
        />
      </form>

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
        <p role="status" className="text-fg-success empty:hidden">
          {resendStatus}
        </p>
        <button
          type="button"
          onClick={() => onRestart()}
          className="text-fg-muted hover:text-fg focus-visible:outline-primary
            cursor-pointer rounded underline-offset-2 hover:underline
            focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Use a different email
        </button>
      </div>
    </>
  );
}

function AccountExists({ email, redirect, onRestart }) {
  return (
    <>
      <span
        className="bg-primary-subtle text-fg-primary flex size-12 items-center
          justify-center rounded-xl"
      >
        <Icon icon={UserCheck01Icon} styles="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        You already have an account
      </h1>
      <p className="text-fg-muted mt-2">
        <span className="text-fg font-medium break-all">{email}</span> is
        already registered. Log in to continue, nothing new was created.
      </p>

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

      <div className="mt-8 flex flex-col items-center gap-2 text-sm">
        <p className="text-fg-muted">
          Don't remember your password?{" "}
          <AuthTextLink link={{ to: "/forgot-password", search: { email } }}>
            Reset it
          </AuthTextLink>
        </p>
        <button
          type="button"
          onClick={() => onRestart()}
          className="text-fg-muted hover:text-fg focus-visible:outline-primary
            cursor-pointer rounded underline-offset-2 hover:underline
            focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Use a different email
        </button>
      </div>
    </>
  );
}

import { Button, Form } from "@reservations/components";
import { Link } from "@tanstack/react-router";
import { accountMutations } from "@reservations/tango/api/account";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import CodeInput from "./CodeInput";
import OauthButton from "./OauthButton";

const CODE_LENGTH = 6;
const EXPIRED_MESSAGE =
  "Your signup expired. Create your account again to get a new code.";
const CONNECTION_ERROR =
  "Couldn't reach the server. Check your connection and try again.";
const RATE_LIMITED_MESSAGE =
  "Too many attempts. Wait a few minutes, then try again.";

const SERVER_ERRORS = {
  invalid_verification_code: {
    field: "code",
    message: "That code isn't right. Check the email and try again.",
  },
  verification_code_expired: {
    field: "code",
    message: "This code expired. Send a new code to continue.",
  },
  too_many_verification_attempts: {
    field: "code",
    message: "Too many incorrect codes. Send a new code to try again.",
  },
  rate_limited: {
    message: RATE_LIMITED_MESSAGE,
  },
};

function validateCode(value) {
  if (value.length !== CODE_LENGTH) {
    return `Enter the ${CODE_LENGTH}-digit code from the email`;
  }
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
  onVerified,
  onRestart,
}) {
  const verifySignup = useMutation(accountMutations.verifySignup());
  const resendCode = useMutation(accountMutations.resendSignupCode());
  const codeFieldRef = useRef();
  const [code, setCode] = useState("");
  const [codeSentAt, setCodeSentAt] = useState(() => Date.now());
  const [resendAt, setResendAt] = useState(pendingSignup.resendAt);
  const [resendStatus, setResendStatus] = useState();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [existingAccount, setExistingAccount] = useState();

  async function verify(values) {
    setResendStatus();

    try {
      await verifySignup.mutateAsync({
        signupToken: pendingSignup.token,
        code: values.code,
      });
    } catch (error) {
      switch (error?.code) {
        case "signup_expired":
          onRestart(EXPIRED_MESSAGE);
          return;
        case "email_not_unique":
          setExistingAccount({ provider: error.meta?.auth_provider });
          return;
        default:
          throw error;
      }
    }

    // the redirect can be a full page load, the button keeps loading until then
    setIsRedirecting(true);
    onVerified();
  }

  async function resend() {
    setResendStatus();

    try {
      const data = await resendCode.mutateAsync(pendingSignup.token);

      setCode("");
      setCodeSentAt(Date.now());
      setResendAt(Date.now() + data.resend_in_seconds * 1000);
      setResendStatus({
        message: `We sent a new code to ${pendingSignup.email}.`,
      });
    } catch (error) {
      switch (error?.code) {
        case "verification_code_cooldown":
          setResendAt(Date.now() + (error.meta?.resend_in_seconds ?? 0) * 1000);
          break;
        case "too_many_verification_codes":
          setResendStatus({
            isError: true,
            message:
              "Too many codes were requested for this email. Try again later.",
          });
          break;
        case "signup_expired":
          onRestart(EXPIRED_MESSAGE);
          break;
        case "rate_limited":
          setResendStatus({ isError: true, message: RATE_LIMITED_MESSAGE });
          break;
        default:
          setResendStatus({
            isError: true,
            message: error?.code ? error.message : CONNECTION_ERROR,
          });
      }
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

      <Form
        key={codeSentAt}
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
            autoFocus
            length={CODE_LENGTH}
            value={code}
            onChange={setCode}
            onComplete={(input) => input.form.requestSubmit()}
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

      <ResendLine
        key={resendAt}
        resendAt={resendAt}
        isResending={resendCode.isPending}
        onResend={resend}
      />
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

function ResendLine({ resendAt, isResending, onResend }) {
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(Math.ceil((resendAt - now) / 1000), 0);

  useEffect(() => {
    if (resendAt <= Date.now()) return;

    const interval = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= resendAt) clearInterval(interval);
    }, 1000);

    return () => clearInterval(interval);
  }, [resendAt]);

  return (
    <p className="text-fg-muted mt-4 text-sm">
      Didn't get it?{" "}
      {secondsLeft > 0 ? (
        <span className="tabular-nums">
          Send a new code in {Math.floor(secondsLeft / 60)}:
          {String(secondsLeft % 60).padStart(2, "0")}
        </span>
      ) : (
        <TextButton onClick={onResend} disabled={isResending}>
          {isResending ? "Sending" : "Send a new code"}
        </TextButton>
      )}
    </p>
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
          >
            Continue with {providerName}
          </OauthButton>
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
            <Link
              to="/forgot-password"
              search={{ email }}
              className="text-fg-primary focus-visible:outline-primary rounded
                font-medium hover:underline focus-visible:outline-2
                focus-visible:outline-offset-2"
            >
              Reset it
            </Link>
          </p>
        </>
      )}
    </>
  );
}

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

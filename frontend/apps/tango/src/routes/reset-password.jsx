import { Button, Form, Input } from "@reservations/components";
import { MIN_PASSWORD_LENGTH, useToast } from "@reservations/lib";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

const SERVER_ERRORS = {
  invalid_reset_token: {
    message: "This reset link is invalid or has expired. Request a new one.",
  },
};

export const Route = createFileRoute("/reset-password")({
  component: RouteComponent,
});

function RouteComponent() {
  const { token } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const { showToast } = useToast();

  async function submitHandler({ password }) {
    setIsLoading(true);

    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ token, password }),
      });

      if (!response.ok) {
        const result = await response.json();
        throw result.error;
      }
    } finally {
      setIsLoading(false);
    }

    showToast({
      message: "Password successfully updated",
      variant: "success",
    });
    navigate({
      from: Route.fullPath,
      to: "/login",
    });
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div
          className="sm:bg-bg-raised sm:border-border sm:shadow-card flex w-full
            max-w-xl flex-col sm:rounded-2xl sm:border sm:p-8"
        >
          <div>
            <h1 className="text-xl font-semibold">
              Invalid token query parameter
            </h1>
            <Link
              from={Route.fullPath}
              to="/login"
              className="text-fg-primary mt-2 inline-block text-sm font-medium
                hover:underline"
            >
              Back to login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div
        className="sm:bg-bg-raised sm:border-border sm:shadow-card flex w-full
          max-w-xl flex-col sm:rounded-2xl sm:border sm:p-8"
      >
        <div className="pb-6">
          <h1 className="text-2xl font-semibold">Reset password</h1>
          <p className="text-fg-muted mt-1 text-sm">Enter your new password</p>
        </div>
        <Form
          onSubmit={submitHandler}
          serverErrors={SERVER_ERRORS}
          className="flex h-full flex-col gap-5"
        >
          <Input
            name="password"
            minLength={MIN_PASSWORD_LENGTH}
            type="password"
            labelText="New password"
            autoComplete="new-password"
          />
          <Input
            name="confirm_password"
            type="password"
            labelText="Confirm new password"
            autoComplete="new-password"
            validate={(value, values) => {
              if (!value) return "Confirm your new password";
              if (value !== values.password) return "Passwords don't match";
            }}
          />
          <Button
            styles="py-2.5"
            type="submit"
            buttonText={isLoading ? "Resetting password" : "Reset password"}
            isLoading={isLoading}
          />
        </Form>
      </div>
    </div>
  );
}

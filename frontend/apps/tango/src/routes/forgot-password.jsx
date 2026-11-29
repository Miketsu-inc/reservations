import { Button, Form, Input } from "@reservations/components";
import { useToast } from "@reservations/lib";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/forgot-password")({
  component: RouteComponent,
});

function RouteComponent() {
  const [isLoading, setIsLoading] = useState(false);
  const { showToast } = useToast();

  async function submitHandler({ email }) {
    setIsLoading(true);

    try {
      const response = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        const result = await response.json();
        throw result.error;
      }

      showToast({
        message: "Email has been sent",
        variant: "success",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div
        className="sm:bg-bg-raised sm:border-border sm:shadow-card flex w-full
          max-w-xl flex-col sm:rounded-2xl sm:border sm:p-8"
      >
        <div className="pb-10">
          <h1 className="text-2xl font-semibold tracking-tight">
            Forgot password
          </h1>
          <p className="text-fg-muted mt-1 text-sm">
            You will get an email with a link to reset your password
          </p>
        </div>
        <Form onSubmit={submitHandler} className="flex h-full flex-col gap-5">
          <Input
            name="email"
            labelText="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
          />
          <Button
            styles="py-2.5"
            type="submit"
            buttonText={isLoading ? "Sending email" : "Send email"}
            isLoading={isLoading}
          />
        </Form>
      </div>
    </div>
  );
}

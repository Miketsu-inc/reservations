import { Button, Form, Input } from "@reservations/components";
import { useToast } from "@reservations/lib";
import { accountMutations } from "@reservations/tango/api/account";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/forgot-password")({
  validateSearch: (search) => ({
    email: typeof search.email === "string" ? search.email : undefined,
  }),
  component: RouteComponent,
});

function RouteComponent() {
  const { email } = Route.useSearch();
  const { showToast } = useToast();
  const forgotPassword = useMutation(accountMutations.forgotPassword());

  async function submitHandler({ email }) {
    await forgotPassword.mutateAsync(email);

    showToast({
      message: "Email has been sent",
      variant: "success",
    });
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
            defaultValue={email}
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
          />
          <Button styles="py-2.5" type="submit" buttonText="Send email" />
        </Form>
      </div>
    </div>
  );
}

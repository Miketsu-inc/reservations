import {
  Button,
  Form,
  Input,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogTrigger,
} from "@reservations/components";
import { MIN_PASSWORD_LENGTH, useToast } from "@reservations/lib";
import { useState } from "react";

const SERVER_ERRORS = {
  incorrect_email_or_password: {
    field: "old_password",
    message: "The password you entered is incorrect",
  },
};

export default function ChangePasswordModal({ trigger }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { showToast } = useToast();

  async function submitHandler({ old_password, new_password }) {
    setIsLoading(true);

    try {
      const response = await fetch("/api/v1/users/password", {
        method: "PUT",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ old_password, new_password }),
      });

      if (!response.ok) {
        const result = await response.json();
        throw result.error;
      }
    } finally {
      setIsLoading(false);
    }

    setIsOpen(false);
    showToast({
      message: "Password updated successfully",
      variant: "success",
    });
  }

  return (
    <ResponsiveDialog open={isOpen} onOpenChange={setIsOpen}>
      <ResponsiveDialogTrigger asChild>{trigger}</ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <div className="w-full p-4 md:w-md">
          <p className="mb-6 text-lg font-semibold">Change password</p>
          <Form
            onSubmit={submitHandler}
            serverErrors={SERVER_ERRORS}
            className="flex flex-col gap-4"
          >
            <Input
              name="old_password"
              type="password"
              labelText="Old password"
              autoComplete="current-password"
            />
            <Input
              name="new_password"
              minLength={MIN_PASSWORD_LENGTH}
              type="password"
              labelText="New password"
              autoComplete="new-password"
            />
            <Input
              name="confirm_new_password"
              type="password"
              labelText="Confirm new password"
              autoComplete="new-password"
              validate={(value, values) => {
                if (!value) return "Confirm your new password";
                if (value !== values.new_password)
                  return "Passwords don't match";
              }}
            />
            <div className="flex flex-row items-center justify-end gap-2 pt-4">
              <ResponsiveDialogClose asChild>
                <Button
                  variant="secondary"
                  styles="px-4 py-2 hidden lg:block"
                  buttonText="Close"
                  type="button"
                />
              </ResponsiveDialogClose>
              <Button
                type="submit"
                styles="px-4 py-2 w-full lg:w-auto"
                buttonText={isLoading ? "Updating" : "Update"}
                isLoading={isLoading}
              />
            </div>
          </Form>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

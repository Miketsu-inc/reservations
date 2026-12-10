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
import { accountMutations } from "@reservations/tango/api/account";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

const SERVER_ERRORS = {
  incorrect_email_or_password: {
    field: "old_password",
    message: "The password you entered is incorrect",
  },
};

export default function ChangePasswordModal({ trigger }) {
  const [isOpen, setIsOpen] = useState(false);
  const { showToast } = useToast();
  const changePassword = useMutation(accountMutations.changePassword());

  async function submitHandler({ old_password, new_password }) {
    await changePassword.mutateAsync({
      oldPassword: old_password,
      newPassword: new_password,
    });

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
                buttonText="Update"
              />
            </div>
          </Form>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

import {
  Button,
  Form,
  Input,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  Select,
} from "@reservations/components";
import { useAuth } from "@reservations/jabulani/lib";
import { MAX_EMAIL_LENGTH, useToast } from "@reservations/lib";
import { useState } from "react";

export default function NewInvitationDialog({ Route, isOpen, onClose }) {
  const { showToast } = useToast();
  const { queryClient } = Route.useRouteContext({ from: Route.id });
  const { merchantId, can } = useAuth();
  const [role, setRole] = useState("staff");

  async function inviteMember({ email }) {
    const response = await fetch(
      `/api/v1/merchants/${merchantId}/team/invitations`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email, role }),
      }
    );

    if (!response.ok) {
      const result = await response.json();
      throw result.error;
    }

    await queryClient.invalidateQueries({
      queryKey: [merchantId, "invitations"],
    });
    showToast({
      message: "Team member invited successfully",
      variant: "success",
    });
    setRole("staff");
    onClose();
  }

  return (
    <ResponsiveDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ResponsiveDialogContent>
        <div className="flex h-full w-full flex-col gap-6 md:w-lg md:p-4">
          <div>
            <p className="text-lg font-semibold">New Invitation</p>
            <p className="text-fg">
              Invite a person to your team. They will get an email asking them
              to join.
            </p>
          </div>
          <Form onSubmit={inviteMember} className="flex flex-col gap-6">
            <div className="flex flex-col gap-4">
              <Input
                name="email"
                type="email"
                labelText="Email"
                placeholder="example@gmail.com"
                maxLength={MAX_EMAIL_LENGTH}
                autoCapitalize="none"
                spellCheck={false}
              />
              <Select
                labelText="Role"
                styles="w-full"
                value={role}
                options={[
                  { value: "staff", label: "Staff" },
                  { value: "admin", label: "Admin" },
                ].filter((option) => can.manage(option.value))}
                onSelect={(option) => setRole(option.value)}
                placeholder="Pick a role"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <ResponsiveDialogClose asChild>
                <Button
                  styles="py-2 px-4 hidden lg:block"
                  buttonText="Cancel"
                  variant="secondary"
                  type="button"
                />
              </ResponsiveDialogClose>
              <Button
                styles="py-2 px-4 w-full lg:w-auto"
                buttonText="Invite"
                variant="primary"
                type="submit"
              />
            </div>
          </Form>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

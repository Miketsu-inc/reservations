import {
  Button,
  Form,
  Input,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  Select,
} from "@reservations/components";
import { teamMutations } from "@reservations/jabulani/api/team";
import { useAuth } from "@reservations/jabulani/lib";
import { MAX_EMAIL_LENGTH, useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

export default function NewInvitationDialog({ isOpen, onClose }) {
  const { showToast } = useToast();
  const { merchantId, can } = useAuth();
  const [role, setRole] = useState("staff");
  const invite = useMutation(teamMutations.invite(merchantId));

  async function inviteMember({ email }) {
    await invite.mutateAsync({ email, role });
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
        <div className="flex h-full w-full flex-col gap-6 px-3 md:w-lg md:p-4">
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

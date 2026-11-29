import {
  Button,
  Form,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  Textarea,
} from "@reservations/components";
import { useState } from "react";

export default function BlacklistModal({ data, isOpen, onClose, onSubmit }) {
  const [reason, setReason] = useState(data?.blacklist_reason || "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setIsSubmitting(true);
    try {
      await onSubmit({ ...data, blacklist_reason: reason.trim() });
    } finally {
      setIsSubmitting(false);
    }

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
        <Form onSubmit={handleSubmit} className="m-3 sm:w-md md:m-4">
          <p className="pb-6 text-xl font-semibold">
            {data?.is_blacklisted
              ? "Remove customer from blacklist"
              : "Blacklist customer"}
          </p>
          <div className="flex items-center justify-center gap-2 py-2">
            <p className="text-lg font-semibold">
              {data?.first_name + " " + data?.last_name}
            </p>
          </div>
          <div
            className="text-fg flex flex-col justify-center gap-4 py-3
              text-center"
          >
            {data?.is_blacklisted ? (
              <p>
                You are about to remove this customer from the blacklist. They
                will be able to create bookings by themselves from now on.
              </p>
            ) : (
              <p>
                You are about to blacklist this customer. They will not be able
                to create bookings from now on. They will see a message asking
                them to contact you for creating a booking once trying.
              </p>
            )}
            <Textarea
              styles="p-2 max-h-20 min-h-20"
              id="blacklist_reason"
              name="blacklist_reason"
              labelText={
                data?.is_blacklisted ? "Your Reason for blacklist" : ""
              }
              required={false}
              placeholder="Add your reason here..."
              value={reason}
              inputData={(data) => setReason(data.value)}
            />
            <p>You can always revert this action later.</p>
          </div>
          <div className="flex flex-row items-center justify-end gap-4">
            <ResponsiveDialogClose asChild>
              <Button
                variant="secondary"
                name="cancel"
                styles="py-2 px-3 hidden lg:block"
                buttonText="Cancel"
                type="button"
                onClick={() => {
                  if (data?.blacklist_reason) {
                    setReason(data.blacklist_reason);
                  } else {
                    setReason("");
                  }
                }}
              />
            </ResponsiveDialogClose>
            <Button
              variant="primary"
              name={data?.is_blacklisted ? "remove" : "blacklist"}
              styles="py-2 px-3 w-full lg:w-auto"
              buttonText={data?.is_blacklisted ? "Remove" : "Blacklist"}
              type="submit"
              isLoading={isSubmitting}
            />
          </div>
        </Form>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

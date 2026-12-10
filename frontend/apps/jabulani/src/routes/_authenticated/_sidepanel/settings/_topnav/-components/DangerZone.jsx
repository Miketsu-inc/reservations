import { Button, Card, DeleteModal } from "@reservations/components";
import { settingsMutations } from "@reservations/jabulani/api/settings";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import DangerZoneItem from "./DangerZoneItem";
import MerchantNameModal from "./MerchantNameModal";

export default function DangerZone() {
  const router = useRouter();
  const { showToast } = useToast();
  const { merchantId, can } = useAuth();
  const deleteMerchant = useMutation(settingsMutations.delete(merchantId));
  const renameMerchant = useMutation(settingsMutations.rename(merchantId));

  function deletehandler() {
    deleteMerchant.mutate(undefined, {
      onSuccess: () => {
        localStorage.removeItem("activeMerchantId");
        showToast({
          message: "Merchant deleted successfully",
          variant: "success",
        });
        router.navigate({ to: "/" });
      },
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  async function handleNameChange(newName) {
    await renameMerchant.mutateAsync(newName);
    // the auth context with the merchant's name and url is built from "me"
    // when the routes load
    await router.invalidate();
    showToast({
      message: "Name changed successfully",
      variant: "success",
    });
  }

  return (
    <section>
      <Card styles="h-auto! border-border-danger! p-6!">
        <h2 className="text-fg-danger font-semibold">Danger zone</h2>
        <p className="text-fg-muted mt-0.5 mb-6 text-sm">
          These actions affect your business identity or permanently remove it.
        </p>
        <div className="flex flex-col gap-5">
          {can.do(ACTIONS.RENAME_MERCHANT) && (
            <>
              <DangerZoneItem
                title="Change business name"
                description="Changing the name also changes the URL of your booking page."
                action={
                  <MerchantNameModal
                    onSubmit={handleNameChange}
                    trigger={
                      <Button
                        variant="danger"
                        styles="py-2 px-3 w-fit text-sm text-nowrap"
                        buttonText="Change name"
                      />
                    }
                  />
                }
              />
              <div className="border-border-subtle border-t" />
            </>
          )}
          <DangerZoneItem
            title="Business visibility"
            description="Make this business private or public."
            buttonText="Change visibility"
          />
          <div className="border-border-subtle border-t" />
          <DangerZoneItem
            title="Ownership transfer"
            description="Transfer this business to another account."
            buttonText="Transfer ownership"
          />
          {can.do(ACTIONS.DELETE_MERCHANT) && (
            <>
              <div className="border-border-subtle border-t" />
              <DangerZoneItem
                title="Delete business"
                description="This permanently deletes the business and cannot be undone."
                action={
                  <DeleteModal
                    onDelete={deletehandler}
                    itemName="this business"
                    trigger={
                      <Button
                        variant="danger"
                        styles="py-2 px-3 w-fit text-sm text-nowrap"
                        buttonText="Delete business"
                      />
                    }
                  />
                }
              />
            </>
          )}
        </div>
      </Card>
    </section>
  );
}

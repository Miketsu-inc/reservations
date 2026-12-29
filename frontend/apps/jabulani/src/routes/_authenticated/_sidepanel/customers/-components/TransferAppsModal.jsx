import { UserSwitchIcon } from "@hugeicons/core-free-icons";
import {
  Button,
  ComboBox,
  Form,
  Icon,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ServerError,
} from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

export default function TransferAppsModal({ fromCustomerId, isOpen, onClose }) {
  const [toCustomerId, setToCustomerId] = useState("");
  const { merchantId } = useAuth();
  const { showToast } = useToast();

  const customersQuery = useQuery({
    ...customerQueries.list(merchantId),
    enabled: isOpen && Boolean(merchantId),
  });

  const transferMutation = useMutation(
    customerMutations.transferBookings(merchantId)
  );

  async function handleTransfer() {
    await transferMutation.mutateAsync({ fromCustomerId, toCustomerId });

    showToast({
      message: "Bookings transferred successfully",
      variant: "success",
    });
    handleClose();
  }

  const customers = customersQuery.data || [];
  const fromCustomer = customers.find(
    (customer) => customer.id === fromCustomerId
  );

  // Dummy and blacklisted customers cannot receive transferred bookings.
  const filteredCustomers = customers.filter(
    (customer) =>
      customer.id !== fromCustomerId &&
      !customer.is_dummy &&
      !customer.is_blacklisted
  );

  const options = filteredCustomers.map((customer) => ({
    value: customer.id,
    label: `${customer.first_name} ${customer.last_name}`,
  }));

  function handleClose() {
    setToCustomerId("");
    transferMutation.reset();
    onClose();
  }

  return (
    <ResponsiveDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <ResponsiveDialogContent>
        <div className="m-3 sm:w-md">
          <p className="pb-6 text-xl font-semibold">Transfer bookings</p>
          <Form onSubmit={handleTransfer}>
            <ServerError styles="mb-4" error={customersQuery.error?.message} />
            <div className="flex items-center justify-center gap-6 py-2 sm:px-4">
              <p className="w-fit text-lg font-semibold sm:text-nowrap">
                {fromCustomer
                  ? `${fromCustomer.first_name} ${fromCustomer.last_name}`
                  : customersQuery.isLoadingError
                    ? "Customer unavailable"
                    : "Loading customer..."}
              </p>
              <Icon icon={UserSwitchIcon} styles="size-7" />
              <ComboBox
                name="to_customer_id"
                options={options}
                value={toCustomerId}
                placeholder="Search customers"
                emptyText={
                  customersQuery.isLoading
                    ? "Loading customers..."
                    : filteredCustomers.length === 0
                      ? "You have no customer to transfer to"
                      : ""
                }
                onSelect={(option) => setToCustomerId(option.value)}
                styles="w-fit"
                maxVisibleItems={5}
                disabled={
                  customersQuery.isLoading || customersQuery.isLoadingError
                }
              />
            </div>
            <div className="flex justify-center py-3">
              <div className="py-4 text-center">
                <p className="text-fg-muted">
                  You are about to transfer all past and future bookings (booked
                  until now) to another customer.
                  <br />
                  This is a permanent action which cannot be reverted!
                </p>
              </div>
            </div>
            <div className="flex flex-row items-center justify-end gap-4">
              <ResponsiveDialogClose asChild>
                <Button
                  variant="secondary"
                  name="cancel"
                  styles="py-2 px-3 hidden lg:block"
                  buttonText="Cancel"
                  type="button"
                />
              </ResponsiveDialogClose>
              <Button
                variant="danger"
                name="transfer"
                styles="py-2 px-3 w-full lg:w-auto"
                buttonText="Transfer"
                type="submit"
                disabled={
                  customersQuery.isLoading ||
                  customersQuery.isLoadingError ||
                  filteredCustomers.length === 0
                }
              />
            </div>
          </Form>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

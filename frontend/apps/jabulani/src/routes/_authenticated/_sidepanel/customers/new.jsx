import { customerMutations } from "@reservations/jabulani/api/customers";
import { useAuth, useCloseOverlay } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import CustomerPage from "./-components/CustomerPage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/new"
)({
  staticData: {
    overlay: { kind: "form", title: "New customer", closeTo: "/customers" },
  },
  component: RouteComponent,
});

function RouteComponent() {
  const close = useCloseOverlay();
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const createCustomer = useMutation(customerMutations.create(merchantId));

  async function saveCustomerHandler(customer) {
    await createCustomer.mutateAsync(customer);

    showToast({
      message: "Customer added successfully",
      variant: "success",
    });
    close();
  }

  return <CustomerPage key="new" onSave={saveCustomerHandler} />;
}

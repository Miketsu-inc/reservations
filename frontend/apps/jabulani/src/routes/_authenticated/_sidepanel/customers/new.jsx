import { customerMutations } from "@reservations/jabulani/api/customers";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import CustomerPage from "./-components/CustomerPage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/new"
)({
  staticData: { bottomNav: "hidden" },
  component: RouteComponent,
});

function RouteComponent() {
  const router = useRouter();
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const createCustomer = useMutation(customerMutations.create(merchantId));

  async function saveCustomerHandler(customer) {
    await createCustomer.mutateAsync(customer);

    showToast({
      message: "Customer added successfully",
      variant: "success",
    });
    router.navigate({
      from: Route.fullPath,
      to: "/customers",
    });
  }

  return <CustomerPage key="new" onSave={saveCustomerHandler} />;
}

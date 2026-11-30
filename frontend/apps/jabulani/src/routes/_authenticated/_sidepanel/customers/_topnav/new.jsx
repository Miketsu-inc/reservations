import { useAuth } from "@reservations/jabulani/lib";
import { invalidateLocalStorageAuth, useToast } from "@reservations/lib";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import CustomerPage from "./-components/CustomerPage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/_topnav/new"
)({
  component: RouteComponent,
});

function RouteComponent() {
  const router = useRouter();
  const { showToast } = useToast();
  const { merchantId } = useAuth();

  async function saveCustomerHandler(customer) {
    const response = await fetch(`/api/v1/merchants/${merchantId}/customers`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify(customer),
    });

    if (!response.ok) {
      invalidateLocalStorageAuth(response.status);
      const result = await response.json();
      throw result.error;
    }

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

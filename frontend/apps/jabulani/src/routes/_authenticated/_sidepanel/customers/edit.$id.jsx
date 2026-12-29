import { Loading, ServerError } from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { useAuth, useCloseOverlay } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import CustomerPage from "./-components/CustomerPage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/edit/$id"
)({
  staticData: {
    overlay: { kind: "form", title: "Edit customer", closeTo: "/customers" },
  },
  component: RouteComponent,
  loader: ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
    params,
  }) => {
    return queryClient.query({
      ...customerQueries.detail(merchantId, params.id),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function RouteComponent() {
  const close = useCloseOverlay();
  const { showToast } = useToast();
  const { id } = Route.useParams();
  const { merchantId } = useAuth();
  const { data, isLoading, isError, error } = useQuery(
    customerQueries.detail(merchantId, id)
  );
  const updateCustomer = useMutation(customerMutations.update(merchantId));

  async function saveCustomerHandler(customer) {
    await updateCustomer.mutateAsync(customer);
    showToast({
      message: "Customer modified successfully",
      variant: "success",
    });

    close();
  }

  if (isLoading) {
    return <Loading />;
  }

  if (isError) {
    return <ServerError error={error.message} />;
  }

  return (
    <CustomerPage key={data.id} customer={data} onSave={saveCustomerHandler} />
  );
}

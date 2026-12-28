import { Loading, ServerError } from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { FormOverlay } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import CustomerPage from "./-components/CustomerPage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/edit/$id"
)({
  staticData: { overlay: true },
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
  errorComponent: ({ error }) => (
    <EditCustomerOverlay>
      <ServerError error={error.message} />
    </EditCustomerOverlay>
  ),
});

function EditCustomerOverlay({ children }) {
  return (
    <FormOverlay title="Edit customer" closeTo="/customers">
      {children}
    </FormOverlay>
  );
}

function RouteComponent() {
  const router = useRouter();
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

    router.history.back();
  }

  if (isLoading) {
    return (
      <EditCustomerOverlay>
        <Loading />
      </EditCustomerOverlay>
    );
  }

  if (isError) {
    return (
      <EditCustomerOverlay>
        <ServerError error={error.message} />
      </EditCustomerOverlay>
    );
  }

  return (
    <CustomerPage key={data.id} customer={data} onSave={saveCustomerHandler} />
  );
}

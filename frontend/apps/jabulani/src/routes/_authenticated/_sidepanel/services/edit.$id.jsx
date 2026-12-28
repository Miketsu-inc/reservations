import { Loading, ServerError } from "@reservations/components";
import { currencyQueries } from "@reservations/jabulani/api/currencies";
import {
  serviceMutations,
  serviceQueries,
} from "@reservations/jabulani/api/services";
import { FormOverlay } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQueries } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import ServicePage from "./-components/ServicePage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/services/edit/$id"
)({
  staticData: { overlay: "form" },
  component: RouteComponent,
  loader: async ({
    params,
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await Promise.all([
      queryClient.query({
        ...serviceQueries.detail(merchantId, params.id),
        staleTime: "static",
      }),
      queryClient.query({
        ...serviceQueries.formOptions(merchantId),
        staleTime: "static",
      }),
      queryClient.query({ ...currencyQueries.list(), staleTime: "static" }),
    ]);
  },
  errorComponent: ({ error }) => (
    <EditServiceOverlay>
      <ServerError error={error.message} />
    </EditServiceOverlay>
  ),
});

function EditServiceOverlay({ children }) {
  return (
    <FormOverlay title="Edit service" closeTo="/services" hasTabs>
      {children}
    </FormOverlay>
  );
}

function RouteComponent() {
  return (
    <EditServiceOverlay>
      <EditService />
    </EditServiceOverlay>
  );
}

function EditService() {
  const { showToast } = useToast();
  const { merchantId } = useAuth();

  const { id } = Route.useParams({ from: Route.id });

  const queryResults = useQueries({
    queries: [
      serviceQueries.detail(merchantId, id),
      serviceQueries.formOptions(merchantId),
    ],
  });
  const updateService = useMutation(serviceMutations.update(merchantId));

  if (queryResults.some((r) => r.isLoading)) {
    return <Loading />;
  }

  if (queryResults.some((r) => r.isError)) {
    const { error } = queryResults.find((r) => r.isError);
    return <ServerError error={error.message} />;
  }

  async function saveServiceHandler(service) {
    await updateService.mutateAsync(service);

    showToast({
      message: "Service updated successfully",
      variant: "success",
    });
  }

  return (
    <ServicePage
      key={queryResults[0].data.id}
      service={queryResults[0].data}
      categories={queryResults[1].data.categories}
      onSave={saveServiceHandler}
      route={Route}
    />
  );
}

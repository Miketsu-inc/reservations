import { Loading, ServerError } from "@reservations/components";
import { currencyQueries } from "@reservations/jabulani/api/currencies";
import {
  serviceMutations,
  serviceQueries,
} from "@reservations/jabulani/api/services";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import ServicePage from "./-components/ServicePage";

export const Route = createFileRoute("/_authenticated/_sidepanel/services/new")(
  {
    staticData: {
      overlay: { kind: "form", title: "New service", closeTo: "/services" },
    },
    component: RouteComponent,
    loader: async ({
      context: {
        queryClient,
        authContext: { merchantId },
      },
    }) => {
      await Promise.all([
        queryClient.query({
          ...serviceQueries.formOptions(merchantId),
          staleTime: "static",
        }),
        queryClient.query({ ...currencyQueries.list(), staleTime: "static" }),
      ]);
    },
    errorComponent: ({ error }) => {
      return <ServerError error={error.message} />;
    },
  }
);

function RouteComponent() {
  const { showToast } = useToast();
  const { merchantId } = useAuth();

  const {
    data: formOptions,
    isLoading,
    isError,
    error,
  } = useQuery(serviceQueries.formOptions(merchantId));
  const createService = useMutation(serviceMutations.create(merchantId));

  if (isLoading) {
    return <Loading />;
  }

  if (isError) {
    return <ServerError error={error.message} />;
  }

  async function saveServiceHandler(service) {
    await createService.mutateAsync(service);

    showToast({
      message: "Service added successfully",
      variant: "success",
    });
  }

  return (
    <ServicePage
      key="new"
      categories={formOptions.categories}
      onSave={saveServiceHandler}
    />
  );
}

import { Loading, ServerError } from "@reservations/components";
import { teamMutations, teamQueries } from "@reservations/jabulani/api/team";
import { useAuth, useCloseOverlay } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import EmployeePage from "./-components/EmployeePage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/members/edit/$id"
)({
  staticData: {
    overlay: { kind: "form", title: "Edit team member", closeTo: "/team" },
  },
  component: RouteComponent,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
    params,
  }) => {
    await queryClient.query({
      ...teamQueries.detail(merchantId, params.id),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function RouteComponent() {
  const { id } = Route.useParams({ from: Route.id });
  const close = useCloseOverlay();
  const { showToast } = useToast();
  const { merchantId, employeeId } = useAuth();

  const {
    data: employee,
    isLoading,
    isError,
    error,
  } = useQuery(teamQueries.detail(merchantId, id));
  const updateEmployee = useMutation(
    teamMutations.update(merchantId, employeeId)
  );

  async function saveEmployee(employee) {
    await updateEmployee.mutateAsync(employee);
    showToast({
      message: "Employee modified successfully",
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

  return <EmployeePage employee={employee} onSave={saveEmployee} />;
}

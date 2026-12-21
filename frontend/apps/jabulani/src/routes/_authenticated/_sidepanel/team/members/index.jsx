import { MailAccount01Icon } from "@hugeicons/core-free-icons";
import { Loading, ServerError } from "@reservations/components";
import { teamMutations, teamQueries } from "@reservations/jabulani/api/team";
import { SubPageLink } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import EmployeeTable from "./-components/EmployeeTable";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/members/"
)({
  component: RouteComponent,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await queryClient.query({
      ...teamQueries.list(merchantId),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function RouteComponent() {
  const router = useRouter();
  const [serverError, setServerError] = useState();
  const { showToast } = useToast();

  const { merchantId } = useAuth();
  const deleteEmployee = useMutation(teamMutations.delete(merchantId));

  const {
    data: employees,
    isLoading,
    isError,
    error,
  } = useQuery(teamQueries.list(merchantId));
  const { data: invitations } = useQuery(teamQueries.invitations(merchantId));
  const pendingCount = invitations?.filter(
    (invitation) => invitation.status === "pending"
  ).length;

  if (isLoading) {
    return <Loading />;
  }

  if (isError) {
    return <ServerError error={error.message} />;
  }

  function handleRowClick(e) {
    const employeeId = e.data.id;
    const target = e.event.target;
    const colId = target.closest("[col-id]")?.getAttribute("col-id");

    if (colId === "actions") {
      return;
    }

    router.navigate({
      from: Route.fullPath,
      to: `${employeeId}`,
    });
  }

  function deleteHandler(employee) {
    deleteEmployee.mutate(employee.id, {
      onSuccess: () => {
        showToast({
          message: "Employee deleted successfully",
          variant: "success",
        });
        setServerError();
      },
      onError: (error) => setServerError(error.message),
    });
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 pb-4">
        <h1 className="flex-1 text-xl font-semibold">Team</h1>
        <SubPageLink
          to="/team/invitations"
          icon={MailAccount01Icon}
          label="Invitations"
          count={pendingCount}
          highlightCount
        />
      </div>
      <ServerError error={serverError} />
      <div className="flex min-h-0 flex-1">
        <EmployeeTable
          data={employees}
          onRowClick={handleRowClick}
          oneNewItem={() =>
            router.navigate({ from: Route.fullPath, to: "new" })
          }
          onDelete={deleteHandler}
          onEdit={(employee) =>
            router.navigate({
              from: Route.fullPath,
              to: `edit/${employee.id}`,
            })
          }
        />
      </div>
    </>
  );
}

import { MenuBackLink } from "@reservations/jabulani/components";
import { MailAccount01Icon } from "@hugeicons/core-free-icons";
import { Button, Icon, Loading, ServerError } from "@reservations/components";
import { teamMutations, teamQueries } from "@reservations/jabulani/api/team";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import EmployeeTable from "./-components/EmployeeTable";
import InvitationsPanel from "./-components/InvitationsPanel";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/members/"
)({
  component: RouteComponent,
  validateSearch: (search) => ({
    invitations: search.invitations === true ? true : undefined,
  }),
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await Promise.all([
      queryClient.query({
        ...teamQueries.list(merchantId),
        staleTime: "static",
      }),
      queryClient.query({
        ...teamQueries.invitations(merchantId),
        staleTime: "static",
      }),
    ]);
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
  const { invitations: showInvitations } = Route.useSearch();
  const { data: invitations = [] } = useQuery(
    teamQueries.invitations(merchantId)
  );
  const pendingCount = invitations.filter(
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

  function setShowInvitations(isOpen) {
    router.navigate({
      from: Route.fullPath,
      search: { invitations: isOpen || undefined },
      replace: true,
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
      <MenuBackLink />
      <h1 className="shrink-0 pb-4 text-xl font-semibold">Team</h1>
      <ServerError error={serverError} />
      <div className="flex min-h-0 flex-1">
        <EmployeeTable
          data={employees}
          onRowClick={handleRowClick}
          oneNewItem={() =>
            router.navigate({ from: Route.fullPath, to: "new" })
          }
          onDelete={deleteHandler}
          actions={
            <Button
              variant="secondary"
              onClick={() => setShowInvitations(true)}
              styles="shrink-0 py-2.5 pr-2.5 pl-3 text-sm font-medium md:py-2"
              buttonText={
                <>
                  Invitations
                  {pendingCount > 0 && (
                    <span
                      className="bg-hover text-fg-muted ml-1.5 inline-block
                        min-w-5 rounded-full px-1.5 text-center text-xs
                        font-semibold tabular-nums"
                    >
                      {pendingCount}
                    </span>
                  )}
                </>
              }
            >
              <Icon
                icon={MailAccount01Icon}
                styles="size-4 mr-1.5 text-fg-muted"
              />
            </Button>
          }
          onEdit={(employee) =>
            router.navigate({
              from: Route.fullPath,
              to: `edit/${employee.id}`,
            })
          }
        />
      </div>
      <InvitationsPanel
        isOpen={Boolean(showInvitations)}
        onClose={() => setShowInvitations(false)}
        invitations={invitations}
      />
    </>
  );
}

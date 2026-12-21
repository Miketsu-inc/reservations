import { Loading, ServerError } from "@reservations/components";
import { teamMutations, teamQueries } from "@reservations/jabulani/api/team";
import { BackLink } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import InvitationsTable from "./-components/InvitationsTable";
import NewInvitationDialog from "./-components/NewInvitationDialog";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/invitations"
)({
  component: RouteComponent,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await queryClient.query({
      ...teamQueries.invitations(merchantId),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function RouteComponent() {
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const revokeInvitation = useMutation(
    teamMutations.revokeInvitation(merchantId)
  );
  const resendInvitation = useMutation(
    teamMutations.resendInvitation(merchantId)
  );

  const [showNewInvitationDialog, setShowNewInvitationDialog] = useState(false);

  const {
    data: invitations,
    isLoading,
    isError,
    error,
  } = useQuery(teamQueries.invitations(merchantId));

  if (isLoading) {
    return <Loading />;
  }

  if (isError) {
    return <ServerError error={error.message} />;
  }

  function revokeHandler(invitation) {
    revokeInvitation.mutate(invitation.id, {
      onSuccess: () =>
        showToast({
          message: "Team member invitation revoked successfully",
          variant: "success",
        }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  function resendHandler(invitation) {
    resendInvitation.mutate(invitation.id, {
      onSuccess: () =>
        showToast({
          message: "Team member invitation resent successfully",
          variant: "success",
        }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  return (
    <>
      <div className="flex shrink-0 flex-col items-start gap-4 pb-4">
        <BackLink to="/team/members">Team</BackLink>
        <h1 className="text-xl font-semibold">Invitations</h1>
      </div>
      <NewInvitationDialog
        isOpen={showNewInvitationDialog}
        onClose={() => setShowNewInvitationDialog(false)}
      />
      <div className="flex min-h-0 flex-1">
        <InvitationsTable
          data={invitations}
          onNewItem={() => setShowNewInvitationDialog(true)}
          onRevoke={revokeHandler}
          onResend={resendHandler}
        />
      </div>
    </>
  );
}

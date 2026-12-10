import { Avatar, Button, Loading, ServerError } from "@reservations/components";
import { JABULANI_URL, authQueries, useToast } from "@reservations/lib";
import {
  accountMutations,
  invitationQueries,
} from "@reservations/tango/api/account";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/invitations")({
  component: RouteComponent,
  loaderDeps: ({ search }) => search,
  beforeLoad: async ({ context: { queryClient }, location }) => {
    try {
      await queryClient.query({ ...authQueries.me(), staleTime: "static" });
    } catch (error) {
      if (error.status === 401) {
        throw redirect({
          from: Route.fullPath,
          to: "/login",
          search: { redirect: location.href },
        });
      }

      throw error;
    }
  },
  loader: async ({ context: { queryClient }, deps: search }) => {
    if (search.token) {
      await queryClient.query({
        ...invitationQueries.detail(search.token),
        staleTime: "static",
      });
    }
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function RouteComponent() {
  const { token } = Route.useSearch();
  const { showToast } = useToast();
  const navigate = Route.useNavigate();

  const { data: invitation, isLoading } = useQuery(
    invitationQueries.detail(token)
  );
  const acceptInvitation = useMutation(accountMutations.acceptInvitation());
  const declineInvitation = useMutation(accountMutations.declineInvitation());

  if (isLoading) {
    return <Loading />;
  }

  function acceptHandler() {
    acceptInvitation.mutate(token, {
      onSuccess: () => window.location.assign(JABULANI_URL),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  function declineHandler() {
    declineInvitation.mutate(token, {
      onSuccess: () => navigate({ from: Route.fullPath, to: "/" }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div
          className="sm:bg-bg-raised sm:border-border sm:shadow-card flex w-full
            max-w-xl flex-col sm:rounded-2xl sm:border sm:p-8"
        >
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Invalid token query parameter
            </h1>
            <Link
              from={Route.fullPath}
              to="/login"
              className="text-fg-primary mt-2 inline-block text-sm font-medium
                hover:underline"
            >
              Back to login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div
        className="sm:bg-bg-raised sm:border-border sm:shadow-card flex w-full
          max-w-xl flex-col gap-6 sm:rounded-2xl sm:border sm:p-8"
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Team Invitation
          </h1>
          <p className="text-fg-muted mt-1 text-sm">
            {`You have been invited to ${invitation?.merchant_name} by ${invitation?.invitor_name}`}
          </p>
          <p className="text-fg-muted text-sm">
            Accept the invitation to join the team
          </p>
          <div className="flex flex-row justify-center py-4">
            <Avatar styles="size-20" />
          </div>
        </div>
        <div className="flex h-full flex-row items-center justify-end gap-4">
          <Button
            styles="py-2 px-4 text-sm"
            variant="secondary"
            type="button"
            buttonText="Decline"
            onClick={declineHandler}
          />
          <Button
            styles="py-2 px-4 text-sm"
            type="button"
            buttonText="Accept"
            onClick={acceptHandler}
          />
        </div>
      </div>
    </div>
  );
}

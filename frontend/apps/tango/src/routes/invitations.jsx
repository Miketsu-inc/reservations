import { Avatar, Button, Loading, ServerError } from "@reservations/components";
import { JABULANI_URL, meQueryOptions, useToast } from "@reservations/lib";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";

async function fetchInvitation(token) {
  const response = await fetch(`/api/v1/invitations/${token}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "content-type": "application/json",
    },
  });

  const result = await response.json();
  if (!response.ok) {
    throw result.error;
  } else {
    return result.data;
  }
}

function invitationQueryOptions(token) {
  return queryOptions({
    queryKey: [token, "get-invitation"],
    queryFn: () => fetchInvitation(token),
    enabled: Boolean(token),
  });
}

export const Route = createFileRoute("/invitations")({
  component: RouteComponent,
  loaderDeps: ({ search }) => search,
  beforeLoad: async ({ context: { queryClient }, location }) => {
    try {
      await queryClient.query({ ...meQueryOptions(), staleTime: "static" });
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
        ...invitationQueryOptions(search.token),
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
    invitationQueryOptions(token)
  );

  if (isLoading) {
    return <Loading />;
  }

  async function acceptHandler() {
    try {
      const response = await fetch(`/api/v1/invitations/${token}/accept`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
      });

      if (!response.ok) {
        const result = await response.json();
        showToast({ message: result.error.message, variant: "error" });
        return;
      }

      window.location.assign(JABULANI_URL);
    } catch (error) {
      showToast({ message: error.message, variant: "error" });
    }
  }

  async function declineHandler() {
    const response = await fetch(`/api/v1/invitations/${token}/decline`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "content-type": "application/json",
      },
    });

    if (!response.ok) {
      const result = await response.json();
      showToast({ message: result.error.message, variant: "error" });
    } else {
      navigate({
        from: Route.fullPath,
        to: "/",
      });
    }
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

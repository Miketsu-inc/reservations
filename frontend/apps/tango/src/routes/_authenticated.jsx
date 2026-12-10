import { Loading, ServerError } from "@reservations/components";
import { authQueries } from "@reservations/lib";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context: { queryClient }, location }) => {
    try {
      await queryClient.query({ ...authQueries.me(), staleTime: "static" });
    } catch (error) {
      if (error.status === 401) {
        throw redirect({
          to: "/login",
          search: { redirect: location.href },
        });
      }

      throw error;
    }
  },
  component: AuthComponent,
  pendingComponent: Loading,
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function AuthComponent() {
  return <Outlet />;
}

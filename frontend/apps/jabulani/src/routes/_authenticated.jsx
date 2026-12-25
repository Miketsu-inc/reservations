import { Loading, ServerError } from "@reservations/components";
import { AuthProvider } from "@reservations/jabulani/lib";
import { authQueries } from "@reservations/lib";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context: { queryClient }, location }) => {
    try {
      const me = await queryClient.query({
        ...authQueries.me(),
        staleTime: "static",
      });

      const stored = localStorage.getItem("activeMerchantId");
      const membership =
        me.memberships.find((e) => e.merchant_id === stored) ??
        me.memberships[0];

      let authContext = null;

      if (membership) {
        authContext = {
          firstName: me.first_name,
          lastName: me.last_name,
          merchantId: membership?.merchant_id,
          merchantName: membership?.merchant_name,
          merchantUrlName: membership?.merchant_url_name,
          employeeId: membership?.employee_id,
          employeeAvatarUrl: membership?.avatar_url,
          role: membership?.role,
          currencyCode: membership?.currency_code,
          permissions: membership?.permissions,
        };

        localStorage.setItem("activeMerchantId", membership.merchant_id);
      } else if (location.pathname !== "/signup") {
        throw redirect({ to: "/signup" });
      }

      return {
        authContext: authContext,
      };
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
  pendingComponent: Loading,
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
  component: AuthOutlet,
});

function AuthOutlet() {
  const authContext = Route.useRouteContext({
    select: (context) => context.authContext,
    structuralSharing: true,
  });

  return (
    <AuthProvider authContext={authContext}>
      <Outlet />
    </AuthProvider>
  );
}

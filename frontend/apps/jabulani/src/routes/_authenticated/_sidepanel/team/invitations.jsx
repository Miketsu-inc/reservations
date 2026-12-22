import { createFileRoute, redirect } from "@tanstack/react-router";

// invitations moved into a panel on the members page
export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/invitations"
)({
  beforeLoad: () => {
    throw redirect({ to: "/team/members", search: { invitations: true } });
  },
});

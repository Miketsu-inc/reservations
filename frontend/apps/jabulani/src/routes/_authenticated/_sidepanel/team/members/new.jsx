import { teamMutations } from "@reservations/jabulani/api/team";
import { useAuth, useCloseOverlay } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import TeamMemberPage from "./-components/EmployeePage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/members/new"
)({
  staticData: {
    overlay: { kind: "form", title: "New team member", closeTo: "/team" },
  },
  component: RouteComponent,
});

function RouteComponent() {
  const close = useCloseOverlay();
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const createEmployee = useMutation(teamMutations.create(merchantId));

  async function saveHandler(employee) {
    await createEmployee.mutateAsync(employee);

    showToast({
      message: "Team member added successfully",
      variant: "success",
    });
    close();
  }

  return <TeamMemberPage onSave={saveHandler} />;
}

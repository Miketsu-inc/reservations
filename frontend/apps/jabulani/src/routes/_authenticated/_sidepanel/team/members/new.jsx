import { teamMutations } from "@reservations/jabulani/api/team";
import { FormOverlay } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import TeamMemberPage from "./-components/EmployeePage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/members/new"
)({
  staticData: { overlay: "form" },
  component: RouteComponent,
});

function RouteComponent() {
  const navigate = Route.useNavigate();
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const createEmployee = useMutation(teamMutations.create(merchantId));

  async function saveHandler(employee) {
    await createEmployee.mutateAsync(employee);

    showToast({
      message: "Team member added successfully",
      variant: "success",
    });
    navigate({
      from: Route.fullPath,
      to: "/team",
    });
  }

  return (
    <FormOverlay title="New team member" closeTo="/team">
      <TeamMemberPage onSave={saveHandler} />
    </FormOverlay>
  );
}

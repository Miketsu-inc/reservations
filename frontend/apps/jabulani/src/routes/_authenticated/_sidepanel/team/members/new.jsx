import { teamMutations } from "@reservations/jabulani/api/team";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import TeamMemberPage from "./-components/EmployeePage";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/team/members/new"
)({
  staticData: { bottomNav: "hidden" },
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

  return <TeamMemberPage onSave={saveHandler} />;
}

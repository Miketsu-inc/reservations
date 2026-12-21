import { User03Icon } from "@hugeicons/core-free-icons";
import { Icon, Loading, ServerError } from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { BackLink } from "@reservations/jabulani/components";
import {
  ACTIONS,
  createPermissionChecker,
  useAuth,
} from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import BlacklistModal from "./-components/BlacklistModal";
import CustomersTable from "./-components/CustomersTable";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/blacklist"
)({
  component: BlacklistPage,
  beforeLoad: ({ context: { authContext } }) => {
    const can = createPermissionChecker(
      authContext.permissions,
      authContext.employeeId
    );

    if (!can.do(ACTIONS.MANAGE_CUSTOMERS)) {
      throw new Error("You don't have access to this page");
    }
  },
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await queryClient.query({
      ...customerQueries.blacklist(merchantId),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function BlacklistPage() {
  const navigate = Route.useNavigate();
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [blacklistModalData, setBlacklistModalData] = useState();
  const { showToast } = useToast();
  const { merchantId } = useAuth();

  const { data, isLoading, isError, error } = useQuery(
    customerQueries.blacklist(merchantId)
  );
  const unblacklist = useMutation(customerMutations.unblacklist(merchantId));

  if (isLoading) {
    return <Loading />;
  }

  if (isError) {
    return <ServerError error={error.message} />;
  }

  function handleRowClick(e) {
    const customerId = e.data.id;
    const target = e.event.target;
    const colId = target.closest("[col-id]")?.getAttribute("col-id");

    if (colId === "actions") {
      return;
    }

    navigate({
      from: Route.fullPath,
      to: `/customers/${customerId}`,
    });
  }

  async function blacklistHandler(id) {
    await unblacklist.mutateAsync(id);
    showToast({
      message: "Customer removed from blacklist successfully",
      variant: "success",
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col justify-center">
      <div className="pb-4">
        <BackLink to="/customers">Customers</BackLink>
        <h1 className="text-xl font-semibold">Blacklisted customers</h1>
      </div>
      <BlacklistModal
        key={blacklistModalData?.id || "new"}
        data={blacklistModalData}
        isOpen={showBlacklistModal}
        onClose={() => setShowBlacklistModal(false)}
        onSubmit={(customer) => blacklistHandler(customer.id)}
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-5">
        <div className="flex min-h-0 w-full flex-1">
          <CustomersTable
            customersData={data}
            onBlackList={(customer) => {
              setBlacklistModalData(customer);
              setTimeout(() => setShowBlacklistModal(true), 0);
            }}
            onEdit={(customer) => {
              navigate({
                from: Route.fullPath,
                to: `/customers/edit/${customer.id}`,
              });
            }}
            onRowClick={handleRowClick}
            noRowsOverlayComponent={NoRowsComponent}
          />
        </div>
      </div>
    </div>
  );
}

function NoRowsComponent() {
  return (
    <div className="text-fg-muted mb-16 flex flex-col items-center gap-4 px-2">
      <Icon icon={User03Icon} styles="size-16" />
      <div className="flex flex-col items-center gap-2">
        <p className="text-fg text-base font-medium">
          No blacklisted customers
        </p>
        <p className="text-sm md:w-2/3">
          You can blacklist clients who violate your policies. Blacklisted
          customers will not be able to create bookings through your booking
          page.
        </p>
      </div>
    </div>
  );
}

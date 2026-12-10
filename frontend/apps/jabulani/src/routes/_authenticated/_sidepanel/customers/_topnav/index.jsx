import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Button, Icon, Loading, ServerError } from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast, useWindowSize } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import BlacklistModal from "./-components/BlacklistModal";
import CustomersTable from "./-components/CustomersTable";
import TransferAppsModal from "./-components/TransferAppsModal";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/_topnav/"
)({
  component: CustomersPage,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await queryClient.query({
      ...customerQueries.list(merchantId),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function CustomersPage() {
  const navigate = Route.useNavigate();
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferCustomerId, setTransferCustomerId] = useState();
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [blacklistModalData, setBlacklistModalData] = useState();
  const [serverError, setServerError] = useState();
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const { windowSize } = useWindowSize();

  const { data, isLoading, isError, error } = useQuery(
    customerQueries.list(merchantId)
  );
  const deleteCustomer = useMutation(customerMutations.delete(merchantId));
  const blacklist = useMutation(customerMutations.blacklist(merchantId));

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
      to: `${customerId}`,
    });
  }

  function deleteHandler(selected) {
    deleteCustomer.mutate(selected.id, {
      onSuccess: () => {
        showToast({
          message: "Customer deleted successfully",
          variant: "success",
        });
        setServerError();
      },
      onError: (error) => setServerError(error.message),
    });
  }

  async function blacklistHandler(customer) {
    await blacklist.mutateAsync({
      customerId: customer.id,
      reason: customer.blacklist_reason,
    });

    showToast({
      message: "Customer blacklisted successfully",
      variant: "success",
    });
  }

  return (
    <div className="h-full">
      <div className="flex flex-row items-start justify-between">
        <h1 className="pb-4 text-xl font-semibold">Customers</h1>
        <Link from={Route.fullPath} to="new">
          <Button
            variant="primary"
            styles="p-2 md:py-2 md:pr-3 md:pl-2.5 text-sm w-fit"
            buttonText={windowSize !== "sm" ? "New Customer" : ""}
          >
            <Icon icon={PlusSignIcon} styles="size-5 md:size-4 md:mr-1.5" />
          </Button>
        </Link>
      </div>
      <div className="flex h-full min-h-0 justify-center">
        <TransferAppsModal
          fromCustomerId={transferCustomerId}
          isOpen={showTransferModal}
          onClose={() => {
            setShowTransferModal(false);
            setTransferCustomerId();
          }}
        />
        <BlacklistModal
          key={blacklistModalData?.id || "new"}
          data={blacklistModalData}
          isOpen={showBlacklistModal}
          onClose={() => setShowBlacklistModal(false)}
          // this list only has customers who aren't blacklisted yet
          onSubmit={blacklistHandler}
        />
        <div className="flex min-h-0 w-full flex-1 flex-col gap-5">
          <ServerError error={serverError} />
          <div className="flex min-h-0 w-full flex-1">
            <CustomersTable
              customersData={data}
              onTransfer={(customerId) => {
                setTransferCustomerId(customerId);
                setTimeout(() => setShowTransferModal(true), 0);
              }}
              onEdit={(customer) => {
                navigate({
                  from: Route.fullPath,
                  to: `edit/${customer.id}`,
                });
              }}
              onDelete={deleteHandler}
              onBlackList={(customer) => {
                setBlacklistModalData(customer);
                setTimeout(() => setShowBlacklistModal(true), 0);
              }}
              onRowClick={handleRowClick}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

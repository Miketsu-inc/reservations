import { PlusSignIcon, UnavailableIcon } from "@hugeicons/core-free-icons";
import { Button, Icon, Loading, ServerError } from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { SubPageLink } from "@reservations/jabulani/components";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useToast, useWindowSize } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import BlacklistModal from "./-components/BlacklistModal";
import CustomersTable from "./-components/CustomersTable";
import TransferAppsModal from "./-components/TransferAppsModal";

export const Route = createFileRoute("/_authenticated/_sidepanel/customers/")({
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
  const { merchantId, can } = useAuth();
  const { windowSize } = useWindowSize();
  const canManage = can.do(ACTIONS.MANAGE_CUSTOMERS);

  const { data, isLoading, isError, error } = useQuery(
    customerQueries.list(merchantId)
  );
  const { data: blacklisted } = useQuery({
    ...customerQueries.blacklist(merchantId),
    enabled: canManage,
  });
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 pb-4">
        <h1 className="flex-1 text-xl font-semibold">Customers</h1>
        {canManage && (
          <SubPageLink
            to="/customers/blacklist"
            icon={UnavailableIcon}
            label="Blacklisted"
            count={blacklisted?.length}
          />
        )}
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
      <div className="flex min-h-0 flex-1 justify-center">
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

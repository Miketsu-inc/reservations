import { PlusSignIcon, User03Icon } from "@hugeicons/core-free-icons";
import {
  Button,
  Icon,
  Loading,
  Select,
  ServerError,
} from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import {
  ACTIONS,
  createPermissionChecker,
  useAuth,
} from "@reservations/jabulani/lib";
import { useToast, useWindowSize } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import BlacklistModal from "./-components/BlacklistModal";
import CustomersTable from "./-components/CustomersTable";
import TransferAppsModal from "./-components/TransferAppsModal";

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "blacklisted", label: "Blacklisted" },
];

export const Route = createFileRoute("/_authenticated/_sidepanel/customers/")({
  component: CustomersPage,
  validateSearch: (search) => ({
    status: search.status === "blacklisted" ? "blacklisted" : undefined,
  }),
  loaderDeps: ({ search: { status } }) => ({ status }),
  loader: async ({
    deps: { status },
    context: { queryClient, authContext },
  }) => {
    const can = createPermissionChecker(
      authContext.permissions,
      authContext.employeeId
    );
    const showBlacklisted =
      status === "blacklisted" && can.do(ACTIONS.MANAGE_CUSTOMERS);

    await queryClient.query({
      ...(showBlacklisted
        ? customerQueries.blacklist(authContext.merchantId)
        : customerQueries.list(authContext.merchantId)),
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
  const { status } = Route.useSearch();
  const showBlacklisted = status === "blacklisted" && canManage;

  const { data, isLoading, isError, error } = useQuery(
    showBlacklisted
      ? customerQueries.blacklist(merchantId)
      : customerQueries.list(merchantId)
  );
  const deleteCustomer = useMutation(customerMutations.delete(merchantId));
  const blacklist = useMutation(customerMutations.blacklist(merchantId));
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
    if (customer.is_blacklisted) {
      await unblacklist.mutateAsync(customer.id);
      showToast({
        message: "Customer removed from blacklist successfully",
        variant: "success",
      });
      return;
    }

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
              filters={
                canManage && (
                  <Select
                    styles="md:w-36"
                    options={STATUS_OPTIONS}
                    value={showBlacklisted ? "blacklisted" : "active"}
                    onSelect={(option) =>
                      navigate({
                        search: {
                          status:
                            option.value === "blacklisted"
                              ? "blacklisted"
                              : undefined,
                        },
                        replace: true,
                      })
                    }
                  />
                )
              }
              noRowsOverlayComponent={
                showBlacklisted ? NoBlacklistedOverlay : undefined
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function NoBlacklistedOverlay() {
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

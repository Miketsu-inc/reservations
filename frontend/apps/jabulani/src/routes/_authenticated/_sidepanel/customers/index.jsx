import { User03Icon } from "@hugeicons/core-free-icons";
import { Icon, Loading, ServerError } from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import BlacklistModal from "./-components/BlacklistModal";
import CustomerFilters from "./-components/CustomerFilters";
import {
  CUSTOMER_FILTERS,
  selectedFilterValues,
  toFilterSearch,
  validateFilterSearch,
} from "./-components/customerFilterConfig";
import CustomersTable from "./-components/CustomersTable";
import TransferAppsModal from "./-components/TransferAppsModal";

export const Route = createFileRoute("/_authenticated/_sidepanel/customers/")({
  staticData: { hasCreateButton: true },
  component: CustomersPage,
  validateSearch: validateFilterSearch,
  loader: async ({ context: { queryClient, authContext } }) => {
    await queryClient.query({
      ...customerQueries.list(authContext.merchantId),
      staleTime: Infinity,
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
  const canManage = can.do(ACTIONS.MANAGE_CUSTOMERS);
  const search = Route.useSearch();
  const filters = CUSTOMER_FILTERS.filter(
    (filter) => canManage || !filter.isManagerOnly
  );
  const { data, isLoading, isLoadingError, error } = useQuery(
    customerQueries.list(merchantId)
  );
  const shownCustomers = data?.filter((customer) =>
    filters.every((filter) =>
      selectedFilterValues(filter, search).includes(filter.valueOf(customer))
    )
  );
  const deleteCustomer = useMutation(customerMutations.delete(merchantId));
  const blacklist = useMutation(customerMutations.blacklist(merchantId));
  const unblacklist = useMutation(customerMutations.unblacklist(merchantId));

  if (isLoading) {
    return <Loading />;
  }

  if (isLoadingError) {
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
      <h1 className="shrink-0 pb-4 text-xl font-semibold">Customers</h1>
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
              customersData={shownCustomers}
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
              onNewItem={() => navigate({ from: Route.fullPath, to: "new" })}
              filters={
                <CustomerFilters
                  filters={filters}
                  search={search}
                  customers={data}
                  shownCount={shownCustomers.length}
                  onChange={(filter, values) =>
                    navigate({
                      search: (prev) => ({
                        ...prev,
                        [filter.key]: toFilterSearch(filter, values),
                      }),
                      replace: true,
                    })
                  }
                  onReset={() => navigate({ search: {}, replace: true })}
                />
              }
              noRowsOverlayComponent={
                search.blacklist === "blacklisted"
                  ? NoBlacklistedOverlay
                  : undefined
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

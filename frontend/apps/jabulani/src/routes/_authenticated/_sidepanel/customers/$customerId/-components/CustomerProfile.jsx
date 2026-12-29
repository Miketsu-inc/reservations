import {
  BirthdayCakeIcon,
  Call02Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Edit03Icon,
  Mail01Icon,
  MoreVerticalIcon,
  UnavailableIcon,
  UserAdd01Icon,
  UserSwitchIcon,
} from "@hugeicons/core-free-icons";
import {
  Avatar,
  Card,
  DeleteModal,
  Icon,
  Loading,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  ServerError,
} from "@reservations/components";
import {
  customerMutations,
  customerQueries,
} from "@reservations/jabulani/api/customers";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { toAvatar, useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import BlacklistModal from "../../-components/BlacklistModal";
import TransferAppsModal from "../../-components/TransferAppsModal";
import ExpandableNote from "./ExpandableNote";

export default function CustomerProfile({ customerId }) {
  const navigate = useNavigate();
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [serverError, setServerError] = useState();
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const profileQuery = useQuery(customerQueries.detail(merchantId, customerId));
  const { data: stats } = useQuery(
    customerQueries.stats(merchantId, customerId)
  );
  const deleteCustomer = useMutation(customerMutations.delete(merchantId));
  const blacklist = useMutation(customerMutations.blacklist(merchantId));
  const unblacklist = useMutation(customerMutations.unblacklist(merchantId));

  if (profileQuery.isLoading) {
    return (
      <section>
        <h2 className="mb-4 text-xl font-semibold">Profile</h2>
        <Loading />
      </section>
    );
  }

  if (profileQuery.isLoadingError) {
    return (
      <section>
        <h2 className="mb-4 text-xl font-semibold">Profile</h2>
        <ServerError error={profileQuery.error?.message} />
      </section>
    );
  }

  const customer = profileQuery.data;
  const { img, initials, name: fullName } = toAvatar(customer);

  const hasContactDetails =
    customer.email || customer.phone_number || customer.birthday;
  const hasBookings =
    (stats?.times_booked ?? 0) > 0 ||
    (stats?.times_confirmed ?? 0) > 0 ||
    (stats?.times_completed ?? 0) > 0 ||
    (stats?.times_cancelled ?? 0) > 0 ||
    (stats?.times_no_show ?? 0) > 0;

  function deleteHandler() {
    deleteCustomer.mutate(customer.id, {
      onSuccess: () => {
        showToast({
          message: "Customer deleted successfully",
          variant: "success",
        });
        navigate({ to: "/customers" });
      },
      onError: (error) => setServerError(error.message),
    });
  }

  async function blacklistHandler(selectedCustomer) {
    if (selectedCustomer.is_blacklisted) {
      await unblacklist.mutateAsync(selectedCustomer.id);
    } else {
      await blacklist.mutateAsync({
        customerId: selectedCustomer.id,
        reason: selectedCustomer.blacklist_reason,
      });
    }

    showToast({
      message: selectedCustomer.is_blacklisted
        ? "Customer removed from blacklist successfully"
        : "Customer blacklisted successfully",
      variant: "success",
    });
  }

  return (
    <section>
      <TransferAppsModal
        fromCustomerId={customer.id}
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
      />
      <BlacklistModal
        key={customer.id}
        data={customer}
        isOpen={showBlacklistModal}
        onClose={() => setShowBlacklistModal(false)}
        onSubmit={blacklistHandler}
      />
      <DeleteModal
        itemName={fullName}
        open={showDeleteModal}
        onOpenChange={setShowDeleteModal}
        onDelete={deleteHandler}
      />

      <ServerError error={serverError} />
      <h2 className="mb-4 text-xl font-semibold">Profile</h2>
      <Card styles="flex h-auto! flex-col gap-4 p-5! sm:p-6!">
        <div className="flex w-full justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar styles="size-14! text-lg!" img={img} initials={initials} />
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-fg truncate text-2xl font-bold">
                {fullName}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                {customer.is_blacklisted && (
                  <span
                    className="bg-danger-subtle text-fg-danger rounded-lg p-1
                      text-sm"
                  >
                    Blacklisted
                  </span>
                )}
                {customer.is_dummy && (
                  <span
                    className="border-border bg-hover text-fg-muted inline-flex
                      items-center gap-1.5 rounded-full border px-2 py-1 text-xs
                      font-medium"
                  >
                    <Icon icon={UserAdd01Icon} styles="size-3.5 shrink-0" />
                    Added manually
                  </span>
                )}
              </div>
            </div>
          </div>
          <CustomerActions
            customer={customer}
            hasBookings={hasBookings}
            onBlacklist={() => setShowBlacklistModal(true)}
            onDelete={() => setShowDeleteModal(true)}
            onEdit={() => navigate({ to: `/customers/edit/${customer.id}` })}
            onTransfer={() => setShowTransferModal(true)}
          />
        </div>

        {hasContactDetails && (
          <div
            className="text-fg-muted flex w-full flex-col items-start gap-3
              text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-6"
          >
            {customer.email && (
              <a
                className="flex min-w-0 items-center gap-2 hover:underline"
                href={`mailto:${customer.email}`}
              >
                <Icon icon={Mail01Icon} styles="size-5 shrink-0" />
                <span className="truncate">{customer.email}</span>
              </a>
            )}
            {customer.phone_number && (
              <a
                className="flex items-center gap-2 hover:underline"
                href={`tel:${customer.phone_number}`}
              >
                <Icon icon={Call02Icon} styles="size-4 shrink-0" />
                {customer.phone_number}
              </a>
            )}
            {customer.birthday && (
              <div className="flex items-center gap-2">
                <Icon icon={BirthdayCakeIcon} styles="size-5 shrink-0" />
                {formatBirthday(customer.birthday)}
              </div>
            )}
          </div>
        )}
        <ExpandableNote text={customer.note} />
      </Card>
    </section>
  );
}

function CustomerActions({
  customer,
  hasBookings,
  onBlacklist,
  onDelete,
  onEdit,
  onTransfer,
}) {
  const { can } = useAuth();
  const canManage = can.do(ACTIONS.MANAGE_CUSTOMERS);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="Customer actions"
          className="hover:bg-hover flex size-9 cursor-pointer items-center
            justify-center rounded-lg"
          type="button"
        >
          <Icon
            icon={MoreVerticalIcon}
            styles="size-5 rotate-90 text-fg-muted"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent side="left" styles="w-auto">
        <div
          className="flex flex-col *:flex *:items-center *:gap-3 *:rounded-lg
            *:p-2"
        >
          {canManage && !customer.is_dummy && (
            <PopoverClose asChild>
              <button
                className="hover:bg-hover cursor-pointer"
                onClick={onBlacklist}
                type="button"
              >
                <Icon
                  icon={
                    customer.is_blacklisted
                      ? CheckmarkCircle02Icon
                      : UnavailableIcon
                  }
                  styles="size-5"
                />
                {customer.is_blacklisted
                  ? "Remove from blacklist"
                  : "Blacklist customer"}
              </button>
            </PopoverClose>
          )}
          <PopoverClose asChild>
            <button
              className="hover:bg-hover cursor-pointer"
              onClick={onEdit}
              type="button"
            >
              <Icon icon={Edit03Icon} styles="size-5" />
              Edit customer
            </button>
          </PopoverClose>
          {canManage && customer.is_dummy && hasBookings && (
            <PopoverClose asChild>
              <button
                className="hover:bg-hover cursor-pointer"
                onClick={onTransfer}
                type="button"
              >
                <Icon icon={UserSwitchIcon} styles="size-5" />
                Transfer bookings
              </button>
            </PopoverClose>
          )}
          {canManage && customer.is_dummy && (
            <PopoverClose asChild>
              <button
                className="hover:bg-hover text-fg-danger cursor-pointer"
                onClick={onDelete}
                type="button"
              >
                <Icon icon={Delete02Icon} styles="size-5" />
                Delete customer
              </button>
            </PopoverClose>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function formatBirthday(dateString) {
  return new Date(dateString).toLocaleDateString([], {
    month: "long",
    day: "numeric",
  });
}

import {
  Calendar02Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  MoreVerticalIcon,
  PlusSignIcon,
  Tick02Icon,
  UnavailableIcon,
  User03Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import {
  Avatar,
  Drawer,
  DrawerContent,
  Icon,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "@reservations/components";
import { toAvatar, useWindowSize } from "@reservations/lib";
import { useState } from "react";
import CustomerProfile from "./CustomerProfile";
import CustomerSelector from "./CustomerSelector";
import NestedSidePanel from "../NestedSidePanel";
import NewCustomerOverlay from "./NewCustomerOverlay";

const statusMap = {
  completed: {
    bgColor: "bg-success",
    icon: <Icon icon={Tick02Icon} styles="size-4 text-white" />,
  },
  "no-show": {
    bgColor: "bg-danger",
    icon: <Icon icon={UnavailableIcon} styles="size-3.5 text-white" />,
  },
  booked: {
    bgColor: "bg-fg-muted",
    icon: <Icon icon={Calendar02Icon} styles="size-3.5 text-white" />,
  },
  confirmed: {
    bgColor: "bg-warning",
    icon: <Icon icon={CheckmarkCircle02Icon} styles="size-3.5 text-white" />,
  },
};

export default function ParticipantManager({
  customers,
  participants = [],
  onRemove,
  onAdd,
  maxParticipants,
  disabled,
  hasStarted,
  onStatusChange,
}) {
  const isFull = participants.length >= maxParticipants;
  const [nestedPageState, setNestedPageState] = useState({
    isOpen: false,
    active: "add",
  });

  const [activeProfile, setActiveProfile] = useState(null);

  const { isWindowSmall } = useWindowSize();

  const handleOpenAdd = () => {
    setNestedPageState({ isOpen: true, active: "add" });
  };

  const handleViewProfile = (customer) => {
    setActiveProfile(customer);
    setNestedPageState({ isOpen: true, active: "view" });
  };

  const handleSaveNewCustomer = (newCustomer) => {
    onAdd([...participants, newCustomer]);
  };

  const ActiveNestedContent = (
    <>
      {nestedPageState.active === "add" && (
        <CustomerSelector
          key={nestedPageState.isOpen}
          onSave={(newParticipants) => {
            onAdd(newParticipants);
            setNestedPageState((prev) => ({ ...prev, isOpen: false }));
          }}
          customers={customers}
          isGroupMode={true}
          maxSelected={maxParticipants}
          selected={participants}
          styles="pt-0!"
        />
      )}
      {nestedPageState.active === "view" && activeProfile && (
        <CustomerProfile
          customer={activeProfile}
          disabled={disabled}
          onRemove={() => {
            onRemove(activeProfile);
            setNestedPageState((prev) => ({ ...prev, isOpen: false }));
          }}
          styles="pt-0!"
        />
      )}
    </>
  );

  return (
    <div className="bg-bg relative flex h-full w-full flex-col">
      {isWindowSmall ? (
        <Drawer
          open={nestedPageState.isOpen}
          onOpenChange={(open) =>
            setNestedPageState((prev) => ({ ...prev, isOpen: open }))
          }
          styles="p-0!"
        >
          <DrawerContent
            styles="h-full"
            popUpStyles={`${nestedPageState.active === "view" && activeProfile ? "" : "h-[calc(80vh+3rem)]! overflow-y-hidden!"}`}
          >
            {ActiveNestedContent}
          </DrawerContent>
        </Drawer>
      ) : (
        <NestedSidePanel
          isOpen={nestedPageState.isOpen}
          onBack={() =>
            setNestedPageState((prev) => ({ ...prev, isOpen: false }))
          }
          styles="size-6"
        >
          {ActiveNestedContent}
        </NestedSidePanel>
      )}
      <div
        className={`${isWindowSmall ? "px-5 pt-0" : "px-4 pt-8"} flex h-full
          flex-col pb-4`}
      >
        <div className="border-border flex flex-col gap-5 border-b pb-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-fg text-lg font-semibold">Participants</p>
            <span
              className="bg-primary-subtle text-fg-primary rounded-full px-2
                py-0.5 text-xs font-semibold"
            >
              {participants.length} / {maxParticipants}
            </span>
          </div>
          {!disabled ? (
            <div className="flex flex-col gap-1">
              <NewCustomerOverlay
                onSave={handleSaveNewCustomer}
                trigger={
                  <button
                    className="hover:not-disabled:bg-hover flex w-full
                      cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5
                      disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={isFull}
                  >
                    <div
                      className="bg-primary-subtle text-fg-primary flex size-12
                        shrink-0 items-center justify-center rounded-full"
                    >
                      <Icon icon={PlusSignIcon} styles="size-6" />
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-fg text-sm">Add new customer</span>
                    </div>
                  </button>
                }
              />
              <button
                className="hover:bg-hover flex w-full cursor-pointer
                  items-center gap-3 rounded-lg px-2 py-1.5"
                onClick={handleOpenAdd}
              >
                <div
                  className="bg-primary-subtle text-fg-primary flex size-12
                    shrink-0 items-center justify-center rounded-full"
                >
                  <Icon icon={User03Icon} styles="size-6 text-fg-primary" />
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-fg text-sm">Select customers</span>
                </div>
              </button>
            </div>
          ) : participants.length > 0 ? (
            <span className="text-fg-muted pb-2 text-sm">
              View all the participants for this booking
            </span>
          ) : null}
        </div>

        <div className="flex-1 scrollbar-none overflow-y-auto pt-4">
          {participants.length === 0 ? (
            <div
              className="flex h-full flex-col items-center justify-start gap-3
                pt-6 text-center"
            >
              <div
                className="bg-bg-inactive flex size-14 items-center
                  justify-center rounded-full"
              >
                <Icon icon={UserGroupIcon} styles="size-7 text-fg-muted" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold">
                  {disabled
                    ? "No participants attended"
                    : "No participants yet"}
                </p>
                {!disabled && (
                  <p className="text-fg-muted text-sm">
                    Add customers to this group booking.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 pb-20">
              {participants.map((participant) => (
                <ParticipantItem
                  key={participant.customer_id}
                  customer={participant}
                  onView={() => handleViewProfile(participant)}
                  onRemove={() => onRemove(participant)}
                  disabled={disabled}
                  hasStarted={hasStarted}
                  onStatusChange={onStatusChange}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ParticipantItem({
  customer,
  onView,
  onRemove,
  disabled,
  hasStarted,
  onStatusChange,
}) {
  const status = statusMap[customer?.status];
  const { img, initials, name } = toAvatar(customer);
  const canSetStatus =
    customer.participant_id &&
    (customer.status === "booked" ||
      (customer.status === "confirmed" && hasStarted));

  return (
    <div
      className="group hover:bg-hover relative flex w-full items-center
        justify-between gap-2 rounded-lg px-2 py-1.5"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="relative shrink-0">
          <Avatar styles="size-12! text-sm!" img={img} initials={initials} />
          {customer.participant_id && (
            <div
              className={`ring-bg absolute -right-1 -bottom-1 inline-flex
              size-4.5 items-center justify-center rounded-full ring-2
              ${status.bgColor}`}
              title={customer.status} // couldnt do with tooltip
            >
              {status.icon}
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="text-fg truncate text-sm font-medium">{name}</span>

          {customer.phone_number && (
            <span className="text-fg-muted text-xs">
              {customer.phone_number}
            </span>
          )}
        </div>
      </div>

      <Popover>
        <PopoverTrigger asChild>
          <button
            className="text-fg-muted hover:bg-hover hover:text-fg cursor-pointer
              rounded-lg p-1.5"
          >
            <Icon icon={MoreVerticalIcon} styles="size-4.5" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="left" styles="w-auto">
          <div className="flex flex-col gap-2">
            {canSetStatus && (
              <div
                className="border-border flex flex-col gap-1 border-b pt-1 pb-2"
              >
                <span className="text-fg-muted pl-2 text-sm">Set Status</span>
                <div
                  className="flex flex-col *:flex *:w-full *:flex-row
                    *:items-center *:rounded-lg *:p-2"
                >
                  {hasStarted && (
                    <PopoverClose asChild>
                      <button
                        className="hover:bg-hover cursor-pointer gap-3 pl-1.5!"
                        onClick={() =>
                          onStatusChange(
                            customer.participant_id,
                            "completed",
                            customer.status
                          )
                        }
                      >
                        <Icon icon={Tick02Icon} styles="size-6 fill-fg" />
                        Completed
                      </button>
                    </PopoverClose>
                  )}
                  {customer.status !== "confirmed" && (
                    <PopoverClose asChild>
                      <button
                        className="hover:bg-hover cursor-pointer gap-3"
                        onClick={() =>
                          onStatusChange(
                            customer.participant_id,
                            "confirmed",
                            customer.status
                          )
                        }
                      >
                        <Icon
                          icon={CheckmarkCircle02Icon}
                          styles="size-5 text-fg"
                        />
                        Confirmed
                      </button>
                    </PopoverClose>
                  )}
                  {hasStarted && (
                    <PopoverClose asChild>
                      <button
                        className="hover:bg-hover cursor-pointer gap-3"
                        onClick={() =>
                          onStatusChange(
                            customer.participant_id,
                            "no-show",
                            customer.status
                          )
                        }
                      >
                        <Icon icon={UnavailableIcon} styles="size-5" />
                        No Show
                      </button>
                    </PopoverClose>
                  )}
                </div>
              </div>
            )}

            <div
              className="flex flex-col *:flex *:w-full *:flex-row *:items-center
                *:rounded-lg *:p-2"
            >
              <PopoverClose asChild>
                <button
                  className="hover:bg-hover cursor-pointer gap-3"
                  onClick={() => {
                    // let the Popover fully close before the drawer opens
                    setTimeout(() => {
                      onView();
                    }, 50);
                  }}
                >
                  <Icon icon={User03Icon} styles="size-5 text-fg" />
                  <p>View Customer</p>
                </button>
              </PopoverClose>
              {!disabled && (
                <PopoverClose asChild>
                  <button
                    onClick={onRemove}
                    className="hover:bg-hover cursor-pointer gap-3"
                  >
                    <Icon
                      icon={Delete02Icon}
                      styles="size-5 mb-0.5 text-fg-danger"
                    />
                    <p className="text-fg-danger">Remove customer</p>
                  </button>
                </PopoverClose>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

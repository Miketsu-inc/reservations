import { PlusSignIcon, WalkingIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { useWindowSize } from "@reservations/lib";
import { Fragment, useState } from "react";
import {
  AddCustomerCard,
  ParticipantsCard,
  SelectedCustomerCard,
} from "./BookingCards";
import CustomerProfile from "./CustomerProfile";
import CustomerSelector from "./CustomerSelector";
import NestedSidePanel from "./NestedSidePanel";
import ParticipantManager from "./ParticipantManager";

export default function ParticipantSection({
  customers,
  participants,
  onChange,
  isGroup,
  maxParticipants,
  readOnly = false,
  onStatusChange,
}) {
  const { isWindowSmall } = useWindowSize();
  const [isExpanded, setIsExpanded] = useState(false);
  const [page, setPage] = useState({ name: null, isOpen: false, key: 0 });

  const hasSelection = participants.length > 0;

  function openPage(name) {
    setPage((prev) => ({ name, isOpen: true, key: prev.key + 1 }));
  }

  function closePage() {
    setPage((prev) => ({ ...prev, isOpen: false }));
  }

  function select(selected) {
    onChange(selected);
    setIsExpanded(false);
    closePage();
  }

  function removeCustomer() {
    select([]);
  }

  function removeParticipant(participant) {
    onChange(
      participants.filter((p) => p.customer_id !== participant.customer_id)
    );
  }

  const participantManager = (
    <ParticipantManager
      customers={customers}
      participants={participants}
      maxParticipants={maxParticipants}
      disabled={readOnly}
      onAdd={onChange}
      onRemove={removeParticipant}
      onStatusChange={onStatusChange}
    />
  );

  if (isWindowSmall) {
    return (
      <>
        <MobileParticipantSummary
          isGroup={isGroup}
          readOnly={readOnly}
          participants={participants}
          maxParticipants={maxParticipants}
          onRemove={removeCustomer}
          onOpen={openPage}
        />
        <NestedSidePanel
          isOpen={page.isOpen}
          onBack={closePage}
          styles="size-8"
        >
          <Fragment key={page.key}>
            {page.name === "customer-selector" && (
              <CustomerSelector
                customers={customers}
                isGroupMode={isGroup}
                selected={participants}
                onSave={select}
              />
            )}
            {page.name === "customer-profile" && hasSelection && (
              <CustomerProfile
                customer={participants[0]}
                onRemove={removeCustomer}
                disabled={readOnly}
              />
            )}
            {page.name === "participant-manager" && participantManager}
          </Fragment>
        </NestedSidePanel>
      </>
    );
  }

  function renderSidebarContent() {
    if (isGroup) return participantManager;

    if (readOnly && !hasSelection) return <PastWalkIn />;

    if (!readOnly && isExpanded) {
      return (
        <CustomerSelector
          customers={customers}
          isGroupMode={false}
          selected={participants}
          onSave={select}
        />
      );
    }

    if (hasSelection) {
      return (
        <CustomerProfile
          customer={participants[0]}
          onRemove={removeCustomer}
          disabled={readOnly}
        />
      );
    }

    return (
      <button
        className="hover:bg-hover flex h-full w-full cursor-pointer flex-col
          items-center px-3 pt-10"
        onClick={() => setIsExpanded(true)}
      >
        <div className="flex flex-col items-center justify-center gap-3">
          <div
            className="bg-primary-subtle text-fg-primary flex size-14
              items-center justify-center rounded-full"
          >
            <Icon icon={PlusSignIcon} styles="size-6" />
          </div>
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold">Add customer</p>
            <span className="text-fg-muted text-xs text-balance">
              Or leave empty for{" "}
              <span className="whitespace-nowrap">walk-ins</span>
            </span>
          </div>
        </div>
      </button>
    );
  }

  return (
    <div
      className={`border-border overflow-hidden border-r transition-all
        duration-200 ease-in-out
        ${isExpanded || hasSelection || isGroup ? "w-80" : "w-40"}`}
    >
      {renderSidebarContent()}
    </div>
  );
}

function MobileParticipantSummary({
  isGroup,
  readOnly,
  participants,
  maxParticipants,
  onRemove,
  onOpen,
}) {
  const hasSelection = participants.length > 0;

  function renderCard() {
    if (isGroup) {
      return readOnly && !hasSelection ? (
        <div
          className="border-border bg-bg-sunken text-fg-muted flex items-center
            gap-3 rounded-lg border px-3 py-2 text-sm"
        >
          <span>No participants attended</span>
        </div>
      ) : (
        <ParticipantsCard
          participants={participants}
          onClick={() => onOpen("participant-manager")}
          maxParticipants={maxParticipants}
        />
      );
    }

    if (hasSelection) {
      return (
        <SelectedCustomerCard
          customer={participants[0]}
          onRemove={onRemove}
          onView={() => onOpen("customer-profile")}
          disabled={readOnly}
        />
      );
    }

    if (readOnly) {
      return (
        <div
          className="border-border bg-bg-sunken flex items-center gap-3
            rounded-lg border px-3 py-2"
        >
          <div
            className="bg-bg-inactive flex size-8 items-center justify-center
              rounded-full"
          >
            <Icon icon={WalkingIcon} styles="text-fg-muted size-4" />
          </div>
          <span className="text-fg-muted text-sm">Walk-in customer</span>
        </div>
      );
    }

    return <AddCustomerCard onClick={() => onOpen("customer-selector")} />;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-fg text-sm">
        {isGroup ? "Participants" : "Customer"}
      </span>
      {renderCard()}
    </div>
  );
}

function PastWalkIn() {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 px-3 py-10
        opacity-70"
    >
      <div
        className="bg-bg-sunken flex size-16 items-center justify-center
          rounded-full"
      >
        <Icon icon={WalkingIcon} styles="fill-fg-muted size-6" />
      </div>
      <div className="text-center">
        <p className="font-semibold">Walk-in Customer</p>
        <button
          className="border-primary hover:bg-primary-subtle mt-2 rounded-md p-2
            text-xs"
        >
          Assign Customer
        </button>
      </div>
    </div>
  );
}

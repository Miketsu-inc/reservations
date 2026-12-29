import { ServerError } from "@reservations/components";
import { customerQueries } from "@reservations/jabulani/api/customers";
import { serviceQueries } from "@reservations/jabulani/api/services";
import { SidePanel } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { useQuery } from "@tanstack/react-query";
import BlockedTimePanel from "./panels/BlockedTimePanel";
import EditBookingPanel from "./panels/booking/EditBookingPanel";
import NewBookingPanel from "./panels/booking/NewBookingPanel";

export default function CalendarSidePanel({
  isOpen,
  onClose,
  onTransitionEnd,
  type,
  data,
  initialStart,
  initialEmployeeId,
  initialAllDay,
  panelKey,
  onSave,
  preferences,
}) {
  const { merchantId } = useAuth();
  const shouldLoadBookingResources =
    isOpen && (type === "new-booking" || type === "edit-booking");

  const {
    data: customers = [],
    isLoadingError: customersIsError,
    error: customersError,
  } = useQuery({
    ...customerQueries.forBooking(merchantId),
    enabled: shouldLoadBookingResources,
  });

  const {
    data: services = [],
    isLoadingError: servicesIsError,
    error: servicesError,
  } = useQuery({
    ...serviceQueries.active(merchantId),
    enabled: shouldLoadBookingResources,
  });

  if (customersIsError || servicesIsError) {
    return (
      <ServerError error={customersError?.message || servicesError?.message} />
    );
  }

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      onTransitionEnd={onTransitionEnd}
    >
      <div key={panelKey} className="bg-bg h-full min-w-full">
        {type === "new-booking" && (
          <NewBookingPanel
            onSave={onSave}
            onClose={onClose}
            categories={services}
            customers={customers}
            initialStart={initialStart}
            initialEmployeeId={initialEmployeeId}
            preferences={preferences}
          />
        )}
        {type === "blocked-time" && (
          <BlockedTimePanel
            blockedTime={data}
            initialStart={initialStart}
            initialEmployeeId={initialEmployeeId}
            initialAllDay={initialAllDay}
            preferences={preferences}
            onClose={onClose}
            onSave={onSave}
          />
        )}
        {type === "edit-booking" && (
          <EditBookingPanel
            originalBookingData={data}
            onClose={onClose}
            onSave={onSave}
            customers={customers}
            categories={services}
            preferences={preferences}
          />
        )}
      </div>
    </SidePanel>
  );
}

import {
  Button,
  CloseButton,
  DatePicker,
  Textarea,
} from "@reservations/components";
import { TeamMemberSelect } from "@reservations/jabulani/components";
import { getDefaultRecurrenceEnd, useAuth } from "@reservations/jabulani/lib";
import {
  addTimeToDate,
  combineDateTimeLocal,
  formatTimeInputValue,
  formatToDateString,
  useToast,
  useWindowSize,
} from "@reservations/lib";
import { useCallback, useState } from "react";
import { RecurSummaryCard, ServiceCard } from "./BookingCards";
import CustomerProfile from "./CustomerProfile";
import CustomerSelector from "./CustomerSelector";
import NestedSidePanel from "./NestedSidePanel";
import {
  MobileParticipantSection,
  ParticipantSideBar,
} from "./ParticipantLogic";
import ParticipantManager from "./ParticipantManager";
import RecurSection from "./RecurSection";
import ServiceSelector from "./ServiceSelector";

function createInitialBookingData(initialStart, employeeId) {
  const start = initialStart ? new Date(initialStart) : new Date();

  return {
    date: start,
    time: formatTimeInputValue(start),
    serviceId: null,
    customers: [],
    employee_id: employeeId,
    merchantNote: "",
  };
}

function createDefaultRecurrenceData(startDate) {
  return {
    isRecurring: false,
    frequency: "weekly",
    endDate: getDefaultRecurrenceEnd(startDate, "weekly"),
    interval: 1,
    intervalUnit: "weeks",
    days: [],
  };
}

export default function NewBookingPanel({
  onSave,
  onClose,
  categories,
  customers,
  initialStart,
  initialEmployeeId,
}) {
  const [isCustomerSectionExpanded, setIsCustomerSectionExpanded] =
    useState(false);
  const [nestedPageState, setNestedPageState] = useState({
    isOpen: false,
    active: "service-selector",
  });
  const { showToast } = useToast();
  const { merchantId, employeeId } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingData, setBookingData] = useState(() =>
    createInitialBookingData(initialStart, initialEmployeeId ?? employeeId)
  );
  const [recurData, setRecurData] = useState(() =>
    createDefaultRecurrenceData(bookingData.date)
  );

  const { isWindowSmall } = useWindowSize();

  const selectedService = categories
    .flatMap((category) => category.services)
    .find((service) => service.id === bookingData.serviceId);
  const isGroupBooking = selectedService?.booking_type === "class";

  const employeeCategories = categories
    .map((category) => ({
      ...category,
      services: category.services.filter((service) =>
        service.employee_ids.includes(bookingData.employee_id)
      ),
    }))
    .filter((category) => category.services.length > 0);
  const hasSelection = bookingData?.customers.length > 0;

  const isMobilePanelActive =
    nestedPageState.active === "customer-selector" ||
    nestedPageState.active === "customer-profile" ||
    nestedPageState.active === "participant-manager";

  const isNestedPanelOpen =
    nestedPageState.isOpen && (isWindowSmall || !isMobilePanelActive);

  function updateBookingData(data) {
    setBookingData((prev) => ({ ...prev, ...data }));
  }

  function handleCollapseCustomerSection() {
    setIsCustomerSectionExpanded(false);
    updateBookingData({ customers: [] });
  }

  function handleSelectCustomers(customers) {
    updateBookingData({ customers: customers });
    if (customers.length > 0) {
      setIsCustomerSectionExpanded(false);
    } else if (!isGroupBooking) {
      handleCollapseCustomerSection();
    }
  }

  function handleRemoveCustomer() {
    updateBookingData({ customers: [] });
    setIsCustomerSectionExpanded(false);
  }

  function handleRemoveParticipant(customerToRemove) {
    const newCustomers = bookingData.customers.filter(
      (c) => c.customer_id !== customerToRemove.customer_id
    );
    updateBookingData({ customers: newCustomers });
  }

  function handleServiceChange(newService) {
    const isNewServiceGroup = newService.booking_type === "class";
    let updatedCustomers = bookingData.customers;

    if (!isNewServiceGroup && bookingData.customers.length > 1) {
      updatedCustomers = [];
    }

    updateBookingData({
      serviceId: newService.id,
      customers: updatedCustomers,
    });

    setNestedPageState((prev) => ({ ...prev, isOpen: false }));
  }

  async function submitHandler() {
    if (isSubmitting) return;

    if (
      !isGroupBooking &&
      recurData.isRecurring &&
      bookingData.customers.length === 0
    ) {
      showToast({
        message: "You must have a participant for a repeating 1-on-1 booking",
        variant: "error",
      });
      return;
    }

    const timestamp = combineDateTimeLocal(
      bookingData.date,
      bookingData.time
    ).toISOString();

    let frequency = recurData.frequency;
    let interval = recurData.interval;
    let days = recurData.days;

    if (recurData.frequency === "custom") {
      if (recurData.intervalUnit === "days") {
        frequency = "daily";
      } else if (recurData.intervalUnit === "weeks") {
        frequency = "weekly";
      }
    } else {
      interval = 1;
      days = [];
    }

    const customerInput = bookingData.customers.map((c) => {
      const payload = {
        first_name: c.first_name,
        last_name: c.last_name,
        email: c.email || null,
        phone_number: c.phone_number || null,
      };

      if (!c.isNewCustomer) {
        payload.id = c.customer_id;
      }

      return payload;
    });

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/v1/merchants/${merchantId}/bookings`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          customers: customerInput,
          service_id: bookingData.serviceId,
          employee_id: bookingData.employee_id,
          timestamp: timestamp,
          merchant_note: bookingData.merchantNote,
          is_recurring: recurData.isRecurring,
          recurrence_rule: {
            frequency: frequency,
            interval: Number(interval),
            weekdays: days,
            until_date: formatToDateString(recurData.endDate),
          },
        }),
      });

      if (!response.ok) {
        const result = await response.json();
        showToast({ message: result.error.message, variant: "error" });
      } else {
        showToast({
          message: "Successfully created the booking",
          variant: "success",
        });
        onSave();
      }
    } catch (err) {
      showToast({ message: err.message, variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectedServiceDuration = useCallback(() => {
    return categories
      ?.flatMap((category) => category.services)
      ?.find((service) => service.id === bookingData.serviceId)?.duration;
  }, [categories, bookingData.serviceId]);

  const combinedStartDateTime = combineDateTimeLocal(
    bookingData.date,
    bookingData.time
  );

  return (
    <div className="flex h-full transition-all duration-300 ease-in-out">
      <ParticipantSideBar
        isGroupBooking={isGroupBooking}
        hasSelection={hasSelection}
        isExpanded={isCustomerSectionExpanded}
        setIsExpanded={setIsCustomerSectionExpanded}
        customers={customers}
        selectedCustomers={bookingData.customers}
        maxParticipants={selectedService?.max_participants}
        onAddCustomer={handleSelectCustomers}
        onRemoveCustomer={handleRemoveCustomer}
        onRemoveParticipant={handleRemoveParticipant}
      />

      <div className={`${isWindowSmall ? "w-full" : "w-110"} relative`}>
        {!selectedService ? (
          <ServiceSelector
            categories={employeeCategories}
            onClose={onClose}
            onSelect={handleServiceChange}
            isNested={false}
          />
        ) : (
          <div className="w-full">
            <NestedSidePanel
              isOpen={isNestedPanelOpen}
              onBack={() =>
                setNestedPageState((prev) => ({ ...prev, isOpen: false }))
              }
              styles="size-8"
            >
              {nestedPageState.active === "service-selector" && (
                <ServiceSelector
                  categories={employeeCategories}
                  onClose={onClose}
                  isNested={true}
                  onSelect={handleServiceChange}
                />
              )}
              {nestedPageState.active === "recurring" && (
                <RecurSection
                  key={nestedPageState.isOpen}
                  booking={{
                    start: combinedStartDateTime,
                    end: addTimeToDate(
                      combinedStartDateTime,
                      0,
                      selectedServiceDuration()
                    ),
                  }}
                  recurringData={recurData}
                  onSave={(recurData) => {
                    setRecurData(recurData);
                    setNestedPageState((prev) => ({ ...prev, isOpen: false }));
                  }}
                />
              )}
              {isWindowSmall && (
                <>
                  {nestedPageState.active === "customer-selector" && (
                    <CustomerSelector
                      key={isNestedPanelOpen}
                      onSave={(customer) => {
                        handleSelectCustomers(customer);
                        setNestedPageState({
                          isOpen: false,
                          active: "customer-selector",
                        });
                      }}
                      customers={customers}
                      isGroupMode={isGroupBooking}
                      walkIn={() => {
                        setNestedPageState({
                          isOpen: false,
                          active: "customer-selector",
                        });
                      }}
                      selected={bookingData.customers}
                    />
                  )}

                  {nestedPageState.active === "customer-profile" && (
                    <CustomerProfile
                      customer={bookingData.customers[0]}
                      onRemove={handleRemoveCustomer}
                    />
                  )}
                  {nestedPageState.active === "participant-manager" && (
                    <ParticipantManager
                      customers={customers}
                      participants={bookingData.customers}
                      onAdd={handleSelectCustomers}
                      onRemove={handleRemoveParticipant}
                      maxParticipants={selectedService?.max_participants}
                    />
                  )}
                </>
              )}
            </NestedSidePanel>
            <div
              className={`relative h-full w-full scrollbar-none overflow-y-auto
                pb-20 ${isWindowSmall ? "pt-0" : "pt-10"} `}
            >
              {isWindowSmall && (
                <div className="flex w-full items-center justify-end px-4 pt-5">
                  <CloseButton
                    onClick={() => {
                      onClose();
                    }}
                    styles="size-8"
                  />
                </div>
              )}
              <div className="flex w-full flex-col gap-6 px-6 pb-6">
                <p className="text-xl font-semibold">New Booking</p>
                <div className="flex w-full flex-col gap-5">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-fg text-sm">Service</span>
                    <ServiceCard
                      onClick={() =>
                        setNestedPageState({
                          isOpen: true,
                          active: "service-selector",
                        })
                      }
                      service={selectedService}
                      isGroup={isGroupBooking}
                    />
                  </label>

                  <MobileParticipantSection
                    isGroupBooking={isGroupBooking}
                    hasSelection={hasSelection}
                    selectedCustomers={bookingData.customers}
                    maxParticipants={selectedService?.max_participants}
                    onRemoveCustomer={handleRemoveCustomer}
                    onOpenCustomerSelector={() =>
                      setNestedPageState({
                        isOpen: true,
                        active: "customer-selector",
                      })
                    }
                    onOpenProfile={() =>
                      setNestedPageState({
                        isOpen: true,
                        active: "customer-profile",
                      })
                    }
                    onOpenParticipantManager={() =>
                      setNestedPageState({
                        isOpen: true,
                        active: "participant-manager",
                      })
                    }
                  />
                  <div className="flex flex-row items-end gap-2">
                    <DatePicker
                      styles=""
                      labelText="Date & time"
                      value={bookingData.date}
                      disabledBefore={new Date()}
                      onSelect={(date) => updateBookingData({ date: date })}
                    />
                    <input
                      className="bg-bg-input border-border-strong
                        hover:not-disabled:not-focus:border-border-hover
                        focus:border-primary focus:ring-primary-focus
                        disabled:text-fg-disabled disabled:border-border h-10.5
                        w-32 rounded-lg border px-3 outline-hidden
                        transition-[border-color,box-shadow] duration-150
                        ease-in-out focus:ring-3 md:h-9.5 md:text-sm
                        dark:scheme-dark"
                      type="time"
                      value={bookingData.time}
                      onChange={(e) => {
                        updateBookingData({ time: e.target.value });
                      }}
                    />
                  </div>
                  <TeamMemberSelect
                    value={bookingData.employee_id}
                    allowedMemberIds={selectedService.employee_ids}
                    onSelect={(option) =>
                      updateBookingData({ employee_id: option.value })
                    }
                  />
                  <div className="flex flex-col gap-1.5">
                    <span className="text-fg text-sm">Repeat</span>
                    <RecurSummaryCard
                      recurData={recurData}
                      booking={{
                        start: combinedStartDateTime,
                        end: addTimeToDate(
                          combinedStartDateTime,
                          0,
                          selectedServiceDuration()
                        ),
                      }}
                      onClick={() =>
                        setNestedPageState({
                          isOpen: true,
                          active: "recurring",
                        })
                      }
                    />
                  </div>
                  <Textarea
                    styles="p-2 text-sm h-24"
                    name="merchantNote"
                    maxLength={300}
                    labelText="Note"
                    placeholder="Write yourself a note here..."
                    required={false}
                    value={bookingData.merchantNote}
                    inputData={(data) =>
                      updateBookingData({ merchantNote: data.value })
                    }
                  />
                </div>
              </div>
              <div
                className="border-border bg-bg items center fixed bottom-0 flex
                  w-full border-t px-6 py-4 lg:w-110"
              >
                <Button
                  styles="py-2 px-4 w-full"
                  variant="primary"
                  name="createButton"
                  buttonText="Create"
                  onClick={submitHandler}
                  isLoading={isSubmitting}
                  disabled={isSubmitting}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

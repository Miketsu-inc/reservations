import {
  ArrowLeft01Icon,
  ArrowReloadHorizontalIcon,
  Calendar02Icon,
  Clock01Icon,
  Tick02Icon,
  UnavailableIcon,
} from "@hugeicons/core-free-icons";
import {
  Button,
  CloseButton,
  DatePicker,
  Icon,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  Textarea,
  TimeInput,
} from "@reservations/components";
import { calendarMutations } from "@reservations/jabulani/api/calendar";
import { TeamMemberSelect } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import {
  combineDateTimeLocal,
  DEFAULT_SERVICE_COLOR,
  formatTimeInputValue,
  timeStringFromDate,
  useToast,
  useWindowSize,
} from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ServiceCard } from "./BookingCards";
import CancelBookingModal from "./CancelBookingModal";
import ParticipantSection from "./ParticipantSection";
import UpdateRecurringModal from "./UpdateRecurringModal";

function monthDateFormat(date) {
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    weekday: "long",
  });
}

function resolveServiceData(service, booking) {
  return {
    booking_type: service?.booking_type ?? booking.booking_type,
    color: service?.color ?? booking.color ?? DEFAULT_SERVICE_COLOR,
    name: service?.name ?? booking.service_name,
    duration: service?.duration ?? booking.duration,
    max_participants: service?.max_participants ?? booking.max_participants,
    price: service?.price ?? booking.price,
    price_type: service?.price_type ?? booking.price_type,
  };
}

export default function EditBookingPanel({
  originalBookingData,
  customers,
  categories,
  onClose,
  onSave,
  preferences,
}) {
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const isPastBooking = new Date(originalBookingData.end) <= new Date();
  const isBookingCompleted =
    originalBookingData.extendedProps.booking_status === "completed";
  const isRecurring = originalBookingData.extendedProps.is_recurring;

  const [isRecurModalOpen, setIsRecurModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const updateBooking = useMutation(
    calendarMutations.updateBooking(merchantId)
  );
  const updateParticipantStatusMutation = useMutation(
    calendarMutations.updateParticipantStatus(merchantId)
  );

  const { isWindowSmall } = useWindowSize();

  const [bookingData, setBookingData] = useState({
    date: originalBookingData.start,
    time: formatTimeInputValue(originalBookingData.start),
    serviceId: originalBookingData.extendedProps.service_id,
    employeeId: originalBookingData.extendedProps.employee_id,
    bookingStatus: originalBookingData.extendedProps.booking_status,
    participants: originalBookingData.extendedProps.participants.map(
      ({ id, ...participant }) => ({ ...participant, participant_id: id })
    ),
    merchantNote: originalBookingData.extendedProps.merchant_note || "",
  });

  const participants = bookingData.participants.map((participant) => {
    const customer = customers.find(
      (c) => c.customer_id === participant.customer_id
    );
    return { ...participant, ...customer };
  });

  const selectedService = categories
    .flatMap((category) => category.services)
    .find((service) => service.id === bookingData.serviceId);

  const isGroupBooking =
    (selectedService?.booking_type ??
      originalBookingData.extendedProps.booking_type) !== "appointment";
  const maxParticipants =
    selectedService?.max_participants ??
    originalBookingData.extendedProps.max_participants;

  function updateBookingData(newData) {
    if (isBookingCompleted) return;
    setBookingData((prev) => ({ ...prev, ...newData }));
  }

  function handleSave(option = "this") {
    setIsRecurModalOpen(false);

    if (updateBooking.isPending) return;

    if (isBookingCompleted) {
      showToast({
        message: "You cant update a completed booking",
        variant: "error",
      });
      return;
    }

    if (!bookingData.time) {
      showToast({ message: "Enter a time", variant: "error" });
      return;
    }

    if (
      !isGroupBooking &&
      isRecurring &&
      bookingData.participants.length === 0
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

    const customerInput = participants.map((p) => {
      const payload = {
        first_name: p.first_name,
        last_name: p.last_name,
        email: p.email || null,
        phone_number: p.phone_number || null,
      };

      if (!p.isNewCustomer) {
        payload.id = p.customer_id;
      }

      return payload;
    });

    updateBooking.mutate(
      {
        bookingId: originalBookingData.extendedProps.id,
        customers: customerInput,
        timestamp: timestamp,
        merchant_note: bookingData.merchantNote,
        employee_id: bookingData.employeeId,
        booking_status: bookingData.bookingStatus,
        update_all_future: option !== "this",
      },
      {
        onSuccess: () => {
          showToast({
            message: "Successfully updated the booking",
            variant: "success",
          });
          onSave();
        },
        onError: (error) =>
          showToast({ message: error.message, variant: "error" }),
      }
    );
  }

  function updateParticipantStatus(id, status) {
    setBookingData((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.participant_id === id ? { ...p, status } : p
      ),
    }));
  }

  function handleStatusChange(participantId, newStatus, oldStatus) {
    updateParticipantStatus(participantId, newStatus);

    updateParticipantStatusMutation.mutate(
      {
        bookingId: originalBookingData.extendedProps.id,
        participantId,
        status: newStatus,
      },
      {
        onSuccess: () => {
          showToast({
            message: "Participant status updated successfully",
            variant: "success",
          });
        },
        onError: (error) => {
          updateParticipantStatus(participantId, oldStatus);
          showToast({ message: error.message, variant: "error" });
        },
      }
    );
  }

  return (
    <div className="flex h-full transition-all duration-300 ease-in-out">
      <UpdateRecurringModal
        isOpen={isRecurModalOpen}
        onClose={() => setIsRecurModalOpen(false)}
        onSave={(option) => handleSave(option)}
      />
      <CancelBookingModal
        bookingId={originalBookingData.extendedProps.id}
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        onDeleted={() => {
          setIsCancelModalOpen(false);
          onSave();
        }}
        isRecurring={isRecurring}
      />

      {!isWindowSmall && (
        <ParticipantSection
          customers={customers}
          participants={participants}
          onChange={(participants) => updateBookingData({ participants })}
          isGroup={isGroupBooking}
          maxParticipants={maxParticipants}
          readOnly={isPastBooking}
          onStatusChange={handleStatusChange}
        />
      )}

      <div className={`${isWindowSmall ? "w-full" : "w-110"} relative`}>
        <div
          className="flex h-full w-full scrollbar-none flex-col overflow-y-auto"
        >
          <BookingHeader
            bookingData={bookingData}
            isBookingCompleted={isBookingCompleted}
            isPastBooking={isPastBooking}
            isGroupBooking={isGroupBooking}
            serviceColor={selectedService?.color ?? DEFAULT_SERVICE_COLOR}
            updateBookingData={updateBookingData}
            onCancel={() => setIsCancelModalOpen(true)}
            onClose={onClose}
          />
          <div className="flex w-full flex-col gap-5 px-6 pt-8 pb-28">
            <label className="flex flex-col gap-1.5">
              <span className="text-fg text-sm">Service</span>
              <ServiceCard
                service={resolveServiceData(
                  selectedService,
                  originalBookingData.extendedProps
                )}
                isGroup={isGroupBooking}
                disabled={true}
              />
            </label>
            {isWindowSmall && (
              <ParticipantSection
                customers={customers}
                participants={participants}
                onChange={(participants) => updateBookingData({ participants })}
                isGroup={isGroupBooking}
                maxParticipants={maxParticipants}
                readOnly={isPastBooking}
                onStatusChange={handleStatusChange}
              />
            )}
            {isPastBooking ? (
              <div
                className="border-border bg-bg-sunken text-fg-muted flex
                  items-center justify-between rounded-lg border px-3 py-2
                  text-sm"
              >
                <div className="flex items-center gap-2">
                  <Icon icon={Calendar02Icon} styles="size-4" />
                  <span>{monthDateFormat(originalBookingData.start)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon icon={Clock01Icon} styles="size-4" />
                  <span>{`${timeStringFromDate(originalBookingData.start, preferences?.time_format)} - ${timeStringFromDate(originalBookingData.end, preferences?.time_format)}`}</span>{" "}
                </div>
              </div>
            ) : (
              <div className="flex flex-row items-end gap-2">
                <DatePicker
                  styles=""
                  labelText="Date"
                  required={false}
                  value={bookingData.date}
                  disabledBefore={new Date()}
                  onSelect={(date) => updateBookingData({ date: date })}
                />
                <div className="w-36 shrink-0">
                  <TimeInput
                    timeFormat={preferences?.time_format}
                    value={bookingData.time}
                    labelText="Time"
                    required={false}
                    onChange={(time) => updateBookingData({ time })}
                  />
                </div>
              </div>
            )}

            <TeamMemberSelect
              value={bookingData.employeeId}
              allowedMemberIds={selectedService?.employee_ids}
              onSelect={(option) =>
                updateBookingData({ employeeId: option.value })
              }
              disabled={isPastBooking || isBookingCompleted}
            />
            {isRecurring && (
              <div className="flex flex-col gap-1.5">
                <span className="text-fg text-sm">Repeat</span>
                <div
                  className="border-border-strong bg-bg-raised flex items-center
                    gap-2 rounded-lg border px-3 py-2.5 md:py-2"
                >
                  <Icon icon={ArrowReloadHorizontalIcon} styles="size-4.5" />
                  <span className="text-[15px] leading-5">
                    Part of repeating series
                  </span>
                </div>
              </div>
            )}
            {!isPastBooking ? (
              <Textarea
                styles="p-2 text-sm h-24"
                name="merchantNote"
                maxLength={300}
                labelText="Merchant Note"
                required={false}
                placeholder="Add notes about this appointment..."
                value={bookingData.merchantNote}
                inputData={(data) =>
                  updateBookingData({ merchantNote: data.value })
                }
              />
            ) : bookingData.merchantNote ? (
              <div className="flex flex-col gap-3">
                <span className="text-sm font-medium">Your Note</span>
                <div className="text-fg-muted text-sm">
                  {bookingData.merchantNote}
                </div>
              </div>
            ) : (
              <></>
            )}
          </div>
        </div>
        {!isBookingCompleted && (
          <div
            className="border-border bg-bg items center fixed bottom-0 flex
              w-full border-t px-6 py-4 lg:w-110"
          >
            <Button
              styles="py-2 px-4 w-full"
              variant="primary"
              name="saveButton"
              buttonText="Save"
              onClick={() => {
                if (isRecurring) {
                  setIsRecurModalOpen(true);
                } else {
                  handleSave();
                }
              }}
              isLoading={updateBooking.isPending}
              disabled={updateBooking.isPending}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function BookingHeader({
  bookingData,
  isBookingCompleted,
  isPastBooking,
  isGroupBooking,
  serviceColor,
  updateBookingData,
  onCancel,
  onClose,
}) {
  const { isWindowSmall } = useWindowSize();

  return (
    <>
      {isWindowSmall && (
        <div
          className="flex w-full items-center justify-end px-4 pt-4"
          style={{ backgroundColor: serviceColor }}
        >
          <CloseButton onClick={onClose} styles="size-8 fill-white" />
        </div>
      )}
      <div
        className="sticky top-0 z-10 -mt-1 flex w-full items-center
          justify-between rounded-b-xl px-5 pt-4 pb-5"
        style={{ backgroundColor: serviceColor }}
      >
        <span className="text-[20px] font-medium text-white opacity-100!">
          {monthDateFormat(bookingData.date)}
        </span>

        {isBookingCompleted ? (
          <div
            className="flex items-center gap-2 rounded-md border border-white/50
              px-3 py-2 text-sm font-medium text-white shadow-lg"
          >
            <div className="rounded-full border-white">
              <Icon icon={Tick02Icon} styles="size-5" />
            </div>
            <span>Completed</span>
          </div>
        ) : (
          <Popover>
            <PopoverTrigger asChild>
              <button
                className="inline-flex items-center gap-3 rounded-md border
                  border-white/50 px-3 py-2 text-sm font-medium text-white
                  shadow-lg"
              >
                <span>{bookingData.bookingStatus}</span>
                <Icon
                  icon={ArrowLeft01Icon}
                  styles="-rotate-90 size-4 mt-0.5 text-white shadow-lg
                    transition-all duration-200"
                />
              </button>
            </PopoverTrigger>
            <PopoverContent styles="w-auto" align="start">
              <div
                className="flex w-32 flex-col *:flex *:w-full *:flex-row
                  *:items-center *:rounded-lg *:p-2"
              >
                {isPastBooking && bookingData.bookingStatus !== "completed" && (
                  <PopoverClose asChild>
                    <button
                      className="hover:bg-hover gap-2"
                      onClick={() =>
                        updateBookingData({ bookingStatus: "completed" })
                      }
                    >
                      <Icon icon={Tick02Icon} styles="size-6 fill-fg" />
                      Completed
                    </button>
                  </PopoverClose>
                )}

                {isPastBooking &&
                  !isGroupBooking &&
                  bookingData.bookingStatus !== "no-show" && (
                    <PopoverClose asChild>
                      <button
                        className="hover:bg-hover text-fg-danger gap-3"
                        onClick={() =>
                          updateBookingData({ bookingStatus: "no-show" })
                        }
                      >
                        <Icon icon={UnavailableIcon} styles="size-5" />
                        No-show
                      </button>
                    </PopoverClose>
                  )}
                {bookingData.bookingStatus !== "confirmed" &&
                  !isPastBooking && (
                    <PopoverClose asChild>
                      <button
                        className="hover:bg-hover cursor-pointer gap-3"
                        onClick={() =>
                          updateBookingData({ bookingStatus: "confirmed" })
                        }
                      >
                        Confirmed
                      </button>
                    </PopoverClose>
                  )}
                {!isPastBooking && (
                  <PopoverClose asChild>
                    <button className="hover:bg-hover">Reschedule</button>
                  </PopoverClose>
                )}
                {!isPastBooking && (
                  <PopoverClose asChild>
                    <button
                      className="hover:bg-hover text-fg-danger"
                      onClick={onCancel}
                    >
                      Cancel
                    </button>
                  </PopoverClose>
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </>
  );
}

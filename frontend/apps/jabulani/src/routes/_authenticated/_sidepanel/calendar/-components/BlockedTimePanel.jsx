import {
  Delete02Icon,
  Edit03Icon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import {
  Button,
  CloseButton,
  DatePicker,
  Form,
  Icon,
  Input,
  Loading,
  ServerError,
  Switch,
  TimeInput,
} from "@reservations/components";
import { calendarMutations } from "@reservations/jabulani/api/calendar";
import { settingsQueries } from "@reservations/jabulani/api/settings";
import { TeamMemberMultiSelect } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import {
  combineDateTimeLocal,
  formatDuration,
  formatTimeInputValue,
  formatToDateString,
  useToast,
  useWindowSize,
} from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

const MIDNIGHT = "00:00";

function addMinutes(time, minutes) {
  const [hours, mins] = time.split(":").map(Number);
  const total = hours * 60 + mins + minutes;
  if (total >= 24 * 60) return MIDNIGHT;

  const endHours = String(Math.floor(total / 60)).padStart(2, "0");
  return `${endHours}:${String(total % 60).padStart(2, "0")}`;
}

function getInitialTimes(start, end, isAllDay) {
  if (!start || isAllDay) return { from_time: "09:00", to_time: "17:00" };

  const from_time = formatTimeInputValue(start);
  if (!end) return { from_time, to_time: addMinutes(from_time, 60) };

  const endsSameDay = formatToDateString(end) === formatToDateString(start);
  return {
    from_time,
    to_time: endsSameDay ? formatTimeInputValue(end) : MIDNIGHT,
  };
}

export default function BlockedTimePanel({
  onClose,
  blockedTime,
  initialStart,
  initialEmployeeId,
  initialAllDay = false,
  preferences,
  onSave,
}) {
  const { isWindowSmall } = useWindowSize();
  const { showToast } = useToast();
  const { merchantId, employeeId } = useAuth();
  const saveBlockedTime = useMutation(
    calendarMutations.saveBlockedTime(merchantId)
  );
  const deleteBlockedTime = useMutation(
    calendarMutations.deleteBlockedTime(merchantId)
  );

  const isEditing = blockedTime !== null;
  const blockedTimeId = blockedTime?.extendedProps.id;

  const [formData, setFormData] = useState(() => {
    const original = blockedTime?.extendedProps;
    const start = blockedTime?.start ?? initialStart;
    const isAllDay = original?.allDay ?? initialAllDay;

    return {
      // null means a custom blocked time
      blocked_time_type_id: original?.blocked_time_type_id ?? null,
      name: original?.name ?? "",
      employee_ids: isEditing
        ? (original.employee_ids ?? [])
        : [initialEmployeeId ?? employeeId],
      date: start ? new Date(start) : new Date(),
      ...getInitialTimes(start, blockedTime?.end, isAllDay),
      is_all_day: isAllDay,
    };
  });

  const { data: blockedTypes = [] } = useQuery(
    settingsQueries.blockedTimeTypes(merchantId)
  );
  const selectedType = blockedTypes.find(
    (type) => type.id === formData.blocked_time_type_id
  );

  function update(data) {
    setFormData((prev) => ({ ...prev, ...data }));
  }

  // a type has a set duration, so the end follows the start
  function handleFromTimeChange(fromTime) {
    update({
      from_time: fromTime,
      ...(fromTime &&
        selectedType && {
          to_time: addMinutes(fromTime, selectedType.duration),
        }),
    });
  }

  function handleTypeSelect(type) {
    update({
      blocked_time_type_id: type?.id ?? null,
      name: type?.name ?? "",
      ...(type &&
        formData.from_time && {
          to_time: addMinutes(formData.from_time, type.duration),
        }),
    });
  }

  async function handleSubmit() {
    const { date, from_time, to_time, ...body } = formData;

    if (body.is_all_day) {
      body.blocked_day = formatToDateString(date);
    } else {
      // 24:00 rolls over to midnight at the start of the next day
      const endTime = to_time === MIDNIGHT ? "24:00" : to_time;
      body.from_date = combineDateTimeLocal(date, from_time).toISOString();
      body.to_date = combineDateTimeLocal(date, endTime).toISOString();
    }

    await saveBlockedTime.mutateAsync({ id: blockedTimeId, ...body });

    showToast({
      message: isEditing
        ? "Blocked Time modified successfully"
        : "Blocked Time added successfully",
      variant: "success",
    });
    onSave();
    onClose();
  }

  function handleDelete() {
    deleteBlockedTime.mutate(blockedTimeId, {
      onSuccess: () => {
        showToast({
          message: "Blocked Time deleted successfully",
          variant: "success",
        });
        onSave();
        onClose();
      },
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  return (
    <Form
      className={`relative h-full w-full scrollbar-none justify-between
        overflow-y-auto ${isWindowSmall ? "pt-0" : "pt-10"} lg:w-110`}
      onSubmit={handleSubmit}
    >
      {isWindowSmall && (
        <div className="flex w-full items-center justify-end px-4 pt-5">
          <CloseButton onClick={onClose} styles="size-8" />
        </div>
      )}

      <div className="flex flex-col gap-5 px-6 pb-6">
        <p className="text-xl font-semibold">
          {isEditing ? "Edit Blocked Time" : "Add Blocked Time"}
        </p>
        <BlockedTypeSection
          onSelect={handleTypeSelect}
          selectedTypeId={formData.blocked_time_type_id}
        />
        {formData.blocked_time_type_id === null && (
          <Input
            styles="w-full"
            type="text"
            id="name"
            name="name"
            labelText="Name"
            placeholder="Lunch Break"
            maxLength={50}
            value={formData.name}
            inputData={(data) => update({ name: data.value })}
          />
        )}

        <DatePicker
          labelText="Date"
          required={false}
          value={formData.date}
          disabledBefore={new Date()}
          onSelect={(date) => update({ date })}
        />
        <div className="my-1 flex items-center gap-4">
          <span className="text-sm">All day</span>
          <Switch
            defaultValue={formData.is_all_day}
            onSwitch={(isAllDay) => update({ is_all_day: isAllDay })}
          />
        </div>
        {!formData.is_all_day && (
          <div className="text-fg grid grid-cols-2 gap-4">
            <TimeInput
              name="from_time"
              labelText="From"
              timeFormat={preferences?.time_format}
              value={formData.from_time}
              onChange={handleFromTimeChange}
            />
            <TimeInput
              name="to_time"
              labelText="To"
              timeFormat={preferences?.time_format}
              value={formData.to_time}
              validate={(value, values) => {
                if (value && value !== MIDNIGHT && value <= values.from_time) {
                  return "The end time must be after the start time";
                }
              }}
              onChange={(time) => update({ to_time: time })}
            />
          </div>
        )}
        <TeamMemberMultiSelect
          name="employee_ids"
          values={formData.employee_ids}
          onSelect={(values) => update({ employee_ids: values })}
          hideWhenSingle
        />
      </div>

      <div
        className="border-border bg-bg fixed bottom-0 flex w-full items-center
          gap-2 border-t px-6 py-4"
      >
        {isEditing && (
          <Button
            styles="p-2 w-fit"
            variant="secondary"
            type="button"
            onClick={handleDelete}
          >
            <Icon icon={Delete02Icon} styles="size-6 text-fg-danger" />
          </Button>
        )}
        <div className="flex flex-1 justify-end gap-3">
          <Button
            type="submit"
            variant="primary"
            styles="p-2 w-full"
            buttonText={isEditing ? "Update" : "Create"}
          />
        </div>
      </div>
    </Form>
  );
}

function BlockedTypeSection({ onSelect, selectedTypeId }) {
  const { merchantId } = useAuth();

  const {
    data: blockedTypes = [],
    isLoading,
    isError,
    error,
  } = useQuery(settingsQueries.blockedTimeTypes(merchantId));

  const scrollRef = useRef(null);

  // "Custom" is the first card, so the types start at index 1
  const selectedIndex =
    selectedTypeId === null
      ? 0
      : blockedTypes.findIndex((t) => t.id === selectedTypeId) + 1;

  useEffect(() => {
    scrollRef.current?.children[selectedIndex]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [selectedIndex, isLoading]);

  if (isError) {
    return <ServerError error={error.message || error} />;
  }

  if (isLoading) {
    return <Loading />;
  }

  return (
    <div className="text-fg flex w-full flex-col gap-3">
      <label className="text-sm">Block time type</label>

      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto pb-2 dark:scheme-dark"
      >
        <TypeCard
          icon={<Icon icon={Edit03Icon} styles="size-7 mt-3" />}
          title="Custom"
          subtitle="New blocked time"
          isSelected={selectedTypeId === null}
          onClick={() => onSelect(null)}
        />
        {blockedTypes.length === 0 && (
          <Link
            to="/settings/blocked-time-types"
            className="border-border hover:border-border-strong flex h-28 w-36
              shrink-0 flex-col items-center justify-center gap-2 rounded-lg
              border-2 transition-all"
          >
            <div
              className="bg-primary-subtle text-fg-primary flex size-12
                items-center justify-center rounded-full"
            >
              <Icon icon={PlusSignIcon} styles="size-6" />
            </div>
            <div className="text-fg-muted text-sm font-medium">
              Add new types
            </div>
          </Link>
        )}
        {blockedTypes.map((type) => (
          <TypeCard
            key={type.id}
            icon={<span className="text-4xl">{type.icon}</span>}
            title={type.name}
            subtitle={formatDuration(type.duration)}
            isSelected={selectedTypeId === type.id}
            onClick={() => onSelect(type)}
          />
        ))}
      </div>
    </div>
  );
}

function TypeCard({ icon, title, subtitle, isSelected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-28 w-36 shrink-0 flex-col items-center justify-center
        gap-2 rounded-lg border-2 transition-all ${
          isSelected
            ? "border-primary"
            : "border-border hover:border-border-strong"
        }`}
    >
      {icon}
      <div className="text-center">
        <div className="text-sm font-medium">{title}</div>
        <div className="text-fg-muted text-xs">{subtitle}</div>
      </div>
    </button>
  );
}

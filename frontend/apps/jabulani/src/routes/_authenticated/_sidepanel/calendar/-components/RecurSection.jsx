import { Button, DatePicker, Input, Select } from "@reservations/components";
import { getDefaultRecurrenceEnd } from "@reservations/jabulani/lib";
import {
  dayNameFromDate,
  getDaySuffix,
  timeStringFromDate,
} from "@reservations/lib";
import { useState } from "react";

function recurUntiText(startDate, endDate) {
  if (!startDate || !endDate) return "";

  const showYear =
    startDate.getFullYear() === endDate.getFullYear() ? false : true;

  const startDateStr = startDate.toLocaleDateString([], {
    year: showYear ? "numeric" : undefined,
    month: "short",
    day: "numeric",
  });

  const endDateStr = endDate.toLocaleDateString([], {
    year: showYear ? "numeric" : undefined,
    month: "short",
    day: "numeric",
  });

  return `${startDateStr} to ${endDateStr}`;
}

function recurFreqText(startDate, freq) {
  switch (freq) {
    case "daily":
      return "daily";
    case "weekly":
      return `every ${dayNameFromDate(startDate)}`;
    case "monthly":
      return `on the ${getDaySuffix(startDate.getDate())} of each month`;
    case "custom":
      return "";
    default:
      return "does not repeat";
  }
}

export default function RecurSection({
  booking,
  recurringData,
  timeFormat,
  onSave,
}) {
  const [recurData, setRecurData] = useState(() => ({
    ...recurringData,
    endDate: recurringData.isRecurring
      ? recurringData.endDate
      : getDefaultRecurrenceEnd(booking.start, recurringData.frequency),
  }));

  function updateRecurData(data) {
    setRecurData((prev) => ({ ...prev, ...data }));
  }

  const days = [
    { label: "Mo", value: "MO" },
    { label: "Tu", value: "TU" },
    { label: "We", value: "WE" },
    { label: "Th", value: "TH" },
    { label: "Fr", value: "FR" },
    { label: "Sa", value: "SA" },
    { label: "Su", value: "SU" },
  ];

  function toggleDay(value) {
    const newDays = recurData.days.includes(value)
      ? recurData.days.filter((d) => d !== value)
      : [...recurData.days, value];

    updateRecurData({ days: newDays });
  }

  function handleFreqSelect(option) {
    if (option.value === "not-repeat") {
      updateRecurData({ isRecurring: false });
    } else {
      const shouldResetEndDate =
        !recurData.isRecurring || recurData.frequency !== option.value;

      updateRecurData({
        isRecurring: true,
        frequency: option.value,
        ...(shouldResetEndDate && {
          endDate: getDefaultRecurrenceEnd(booking.start, option.value),
        }),
      });
    }
  }

  return (
    <div className="relative h-full w-full">
      <div className="flex h-full flex-1 flex-col gap-6 px-6">
        <p className="text-xl font-semibold">Repeat</p>

        <div className="flex h-full flex-1 flex-col gap-5">
          <Select
            labelText="Frequency"
            required={false}
            styles="w-full"
            options={[
              { value: "not-repeat", label: "Doesn't repeat" },
              { value: "daily", label: "Daily" },
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
              { value: "custom", label: "Custom" },
            ]}
            value={
              !recurData?.isRecurring ? "not-repeat" : recurData?.frequency
            }
            onSelect={handleFreqSelect}
          />

          <div
            className={`flex flex-col overflow-hidden transition-all
              duration-300 ease-in-out ${
                recurData?.isRecurring
                  ? "max-h-125 translate-y-0 opacity-100"
                  : "max-h-0 -translate-y-2 opacity-0"
              }`}
          >
            <div className="flex flex-col gap-6">
              <p
                className="bg-bg-raised text-fg-muted rounded-lg px-3 py-2.5
                  text-sm"
              >
                {`Repeats ${recurFreqText(
                  booking.start,
                  recurData?.frequency
                )} at ${timeStringFromDate(booking.start, timeFormat)} - ${timeStringFromDate(booking.end, timeFormat)}
              from ${recurUntiText(booking?.start, recurData?.endDate)}`}
              </p>

              {recurData?.frequency === "custom" && (
                <div className="flex flex-col gap-3 pt-2">
                  <div>
                    <p className="pb-1 text-sm">Days</p>
                    <div
                      className="flex w-full flex-row items-center gap-1
                        md:gap-2"
                    >
                      {days.map(({ label, value }) => {
                        const isSelected = recurData?.days?.includes(value);
                        return (
                          <button
                            key={value}
                            onClick={() => toggleDay(value)}
                            className={`${
                              isSelected
                                ? `border-primary bg-primary-subtle
                                  text-fg-primary`
                                : "border-border hover:border-primary"
                            } text-fg-muted size-10 flex-1 cursor-pointer
                            rounded-full border-2 p-2 text-center text-sm
                            font-medium transition-all duration-200 md:size-12
                            md:text-base`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <Input
                    labelText="Interval"
                    childrenSide="right"
                    required={false}
                    type="number"
                    inputData={(data) =>
                      updateRecurData({ interval: data.value })
                    }
                    value={recurData.interval}
                  >
                    <Select
                      styles="rounded-l-none min-w-24!"
                      options={[
                        { value: "days", label: "days" },
                        { value: "weeks", label: "weeks" },
                      ]}
                      onSelect={(option) =>
                        updateRecurData({ intervalUnit: option.value })
                      }
                      value={recurData.intervalUnit}
                    />
                  </Input>
                </div>
              )}

              <DatePicker
                labelText="End date"
                required={false}
                styles="w-full"
                value={recurData.endDate}
                disabledBefore={booking.start}
                onSelect={(date) => updateRecurData({ endDate: date })}
              />
            </div>
          </div>
        </div>
        <div
          className="border-border bg-bg items center fixed right-0 bottom-0
            left-0 flex w-full border-t px-6 py-4"
        >
          <Button
            styles="py-2 px-4 w-full"
            variant="primary"
            name="createButton"
            buttonText="Save"
            onClick={() => onSave(recurData)}
          />
        </div>
      </div>
    </div>
  );
}

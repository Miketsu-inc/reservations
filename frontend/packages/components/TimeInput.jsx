import { Clock01Icon } from "@hugeicons/core-free-icons";
import {
  getSegments,
  stepSegment,
  toSegmentValues,
  toValue,
  typeDigit,
  useWindowSize,
} from "@reservations/lib";
import { useRef, useState } from "react";
import { LabelWrapper } from "./Form.jsx";
import Icon from "./Icon.jsx";
import Input from "./Input.jsx";
import { useFormField } from "./useFormField.js";

export default function TimeInput({ timeFormat, onChange, ...props }) {
  const { isWindowSmall } = useWindowSize();

  if (isWindowSmall) {
    return (
      <Input
        {...props}
        type="time"
        value={props.value ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
      />
    );
  }

  return (
    <TimeField
      {...props}
      key={timeFormat}
      is12Hour={timeFormat === "12-hour"}
      onChange={onChange}
    />
  );
}

const SEGMENT_LABELS = { hour: "Hours", minute: "Minutes", period: "AM or PM" };

function TimeField({
  id,
  name,
  value = "",
  onChange,
  is12Hour,
  labelText,
  required,
  disabled,
  validate,
  error,
  styles = "",
}) {
  const field = useFormField({
    id,
    name,
    type: "time",
    required: required !== false && !disabled,
    validate,
    error,
    getValue: () => value,
  });
  const isInvalid = Boolean(field.error);

  // a half-typed time, which the value can't hold since it's "" until the
  // time is complete, the value is shown otherwise
  const [incompleteSegmentValues, setIncompleteSegmentValues] = useState(null);
  const [pendingDigit, setPendingDigit] = useState(null);
  const segmentRefs = useRef({});
  const segments = getSegments(is12Hour);

  const segmentValues =
    incompleteSegmentValues && !value
      ? incompleteSegmentValues
      : toSegmentValues(value, is12Hour);
  const isEmpty = segmentValues.hour === null && segmentValues.minute === null;

  function update(nextSegmentValues) {
    const nextValue = toValue(nextSegmentValues, is12Hour);
    setIncompleteSegmentValues(nextValue ? null : nextSegmentValues);

    if (nextValue !== value) {
      onChange?.(nextValue);
      field.onChange(nextValue);
    }
  }

  function focusNext(segment, offset) {
    const next = segments[segments.indexOf(segment) + offset];
    if (next) segmentRefs.current[next]?.focus();
  }

  function handleKeyDown(segment, e) {
    if (disabled) return;
    const { key } = e;

    if (/^\d$/.test(key) && segment !== "period") {
      const waiting =
        pendingDigit?.segment === segment ? pendingDigit.digit : "";
      const result = typeDigit(segment, waiting, key, is12Hour);

      update({ ...segmentValues, [segment]: result.number });
      setPendingDigit(result.advance ? null : { segment, digit: key });
      if (result.advance) focusNext(segment, 1);
    } else if (is12Hour && /^[ap]$/i.test(key)) {
      update({
        ...segmentValues,
        period: key.toLowerCase() === "a" ? "AM" : "PM",
      });
      segmentRefs.current.period?.focus();
    } else if (key === "Backspace") {
      setPendingDigit(null);
      const previous = segments[segments.indexOf(segment) - 1];

      if (segmentValues[segment] !== null) {
        update({ ...segmentValues, [segment]: null });
      } else if (previous) {
        // an empty segment hands backspace to the one before it
        update({ ...segmentValues, [previous]: null });
        segmentRefs.current[previous]?.focus();
      }
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      setPendingDigit(null);
      const delta = key === "ArrowUp" ? 1 : -1;
      const next = stepSegment(
        segment,
        segmentValues[segment],
        delta,
        is12Hour
      );
      update({ ...segmentValues, [segment]: next });
    } else if (key === "ArrowLeft") {
      focusNext(segment, -1);
    } else if (key === "ArrowRight" || key === " ") {
      focusNext(segment, 1);
    } else {
      return;
    }

    e.preventDefault();
  }

  function focusDefaultSegment() {
    if (disabled) return;
    const firstEmpty = segments.find((s) => segmentValues[s] === null);
    segmentRefs.current[firstEmpty ?? "minute"]?.focus();
  }

  function handleMouseDown(e) {
    if (e.target.getAttribute("role") === "spinbutton") return;

    e.preventDefault();
    focusDefaultSegment();
  }

  function getText(segment) {
    const segmentValue = segmentValues[segment];
    if (segment === "period") return segmentValue ?? "AM";
    if (segmentValue !== null) return String(segmentValue).padStart(2, "0");
    return pendingDigit?.segment === segment ? `${pendingDigit.digit}_` : "_ _";
  }

  return (
    <LabelWrapper
      labelText={labelText}
      required={required}
      field={field}
      onLabelClick={focusDefaultSegment}
    >
      <div
        role="group"
        aria-labelledby={labelText ? `${field.inputId}-label` : undefined}
        aria-label={labelText ? undefined : "Time"}
        onMouseDown={handleMouseDown}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setPendingDigit(null);
        }}
        className={`${
          isInvalid
            ? "border-danger! focus-within:ring-danger-focus"
            : "focus-within:border-primary focus-within:ring-primary-focus"
          } ${
          disabled
            ? "border-border bg-bg-sunken text-fg-disabled"
            : `bg-bg-input border-border-strong text-fg
              hover:not-focus-within:border-border-hover cursor-text`
          } flex h-10.5 w-full items-center rounded-lg border px-3
          transition-[border-color,box-shadow] duration-150 ease-in-out
          focus-within:ring-3 md:h-9.5 md:text-sm ${styles}`}
      >
        {segments.map((segment) => (
          <span key={segment} className="contents">
            {segment === "minute" && (
              <span
                aria-hidden="true"
                className={`${isEmpty ? "text-fg-muted" : ""} px-0.5`}
              >
                :
              </span>
            )}
            <span
              id={segment === "hour" ? field.inputId : undefined}
              ref={(el) => {
                segmentRefs.current[segment] = el;
              }}
              role="spinbutton"
              tabIndex={disabled ? -1 : 0}
              aria-label={SEGMENT_LABELS[segment]}
              aria-valuenow={
                segment === "period"
                  ? undefined
                  : (segmentValues[segment] ?? undefined)
              }
              aria-valuetext={
                segmentValues[segment] === null ? "Empty" : getText(segment)
              }
              aria-disabled={disabled || undefined}
              aria-invalid={isInvalid || undefined}
              aria-describedby={
                segment === "hour" ? field.describedBy : undefined
              }
              onKeyDown={(e) => handleKeyDown(segment, e)}
              onFocus={() => setPendingDigit(null)}
              className={`${segment === "period" ? "ml-1 w-[3ch]" : "w-[3ch]"}
              ${segmentValues[segment] === null ? "text-fg-muted" : ""}
              focus:bg-primary-subtle focus:text-fg-primary rounded text-center
              whitespace-pre tabular-nums outline-hidden`}
            >
              {getText(segment)}
            </span>
          </span>
        ))}
        <Icon
          icon={Clock01Icon}
          styles="text-fg-muted ms-auto size-4.5 shrink-0"
        />
      </div>
    </LabelWrapper>
  );
}

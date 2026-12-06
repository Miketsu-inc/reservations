import { ErrorMessage, useFormField } from "@reservations/components";
import { useState } from "react";
import { flushSync } from "react-dom";

// A single real input sits invisibly on top of the cells, so pasting,
// one-time-code autofill and screen readers all work like on a normal input
export default function CodeInput({
  id,
  name,
  length,
  value,
  onChange,
  onComplete,
  validate,
  disabled,
  inputRef,
  ...props
}) {
  const [isFocused, setIsFocused] = useState(false);
  const field = useFormField({ id, name, validate });
  const activeIndex = Math.min(value.length, length - 1);
  const isInvalid = !!field.error;

  function handleChange(e) {
    const digits = e.target.value.replace(/\D/g, "").slice(0, length);
    // flushSync so a submit started from onComplete reads the new value
    flushSync(() => onChange(digits));
    field.onChange(digits);

    if (digits.length === length && value.length !== length) {
      onComplete?.();
    }
  }

  return (
    <div>
      <div className="relative">
        <input
          ref={inputRef}
          id={field.inputId}
          name={name}
          value={value}
          onChange={handleChange}
          onFocus={(e) => {
            setIsFocused(true);
            // keep the caret at the end, the cells can't show a caret anywhere else
            const end = e.target.value.length;
            e.target.setSelectionRange(end, end);
          }}
          onBlur={() => setIsFocused(false)}
          onSelect={(e) => {
            const end = e.target.value.length;
            if (e.target.selectionStart !== end) {
              e.target.setSelectionRange(end, end);
            }
          }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={length}
          disabled={disabled}
          aria-invalid={isInvalid || undefined}
          aria-describedby={field.describedBy}
          className="absolute inset-0 z-20 h-full w-full cursor-text opacity-0
            disabled:cursor-not-allowed"
          {...props}
        />
        {/* the cells read as one input, so focus and errors style the whole
            group like any other input and the current cell is only tinted */}
        <div
          aria-hidden="true"
          className={`flex overflow-hidden rounded-lg border
            transition-[border-color,box-shadow] duration-150
            ${isInvalid ? "border-danger" : isFocused ? "border-primary" : "border-border-strong"}
            ${isFocused ? (isInvalid ? "ring-danger-focus ring-3" : "ring-primary-focus ring-3") : ""}
            ${disabled ? "bg-bg-sunken text-fg-disabled" : "bg-bg-input text-fg"}`}
        >
          {Array.from({ length }, (_, i) => {
            const digit = value[i];
            const isActive = isFocused && i === activeIndex && !disabled;

            return (
              <div
                key={i}
                className={`border-border flex h-13 flex-1 items-center
                justify-center border-l text-2xl font-semibold tabular-nums
                first:border-l-0 ${isActive ? "bg-primary-subtle" : ""}`}
              >
                {digit}
                {isActive && !digit && (
                  <span
                    className="bg-fg motion-safe:animate-caret-blink h-6 w-px"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <ErrorMessage field={field} />
    </div>
  );
}

import { useState } from "react";

const sizes = {
  small: { track: "h-5 w-8", on: "right-1 left-4", off: "right-4 left-1" },
  medium: { track: "h-6 w-10", on: "right-1 left-5", off: "right-5 left-1" },
  large: { track: "h-7 w-12", on: "right-1 left-6", off: "right-6 left-1" },
};

// The leading edge moves first and the trailing edge catches up, so the thumb
// stretches towards its new position and then pulls back into a circle.
const thumbTransitions = {
  on: "[transition:right_150ms_ease-out,left_200ms_ease-in-out_75ms]",
  off: "[transition:left_150ms_ease-out,right_200ms_ease-in-out_75ms]",
};

export default function Switch({
  size = "medium",
  defaultValue = false,
  variant = "default",
  disabled = false,
  onSwitch,
  styles = "",
  ...props
}) {
  const [isOn, setIsOn] = useState(defaultValue);
  const state = isOn ? "on" : "off";

  return (
    <button
      aria-checked={isOn}
      role="switch"
      type="button"
      disabled={disabled}
      onClick={() => {
        if (!disabled) {
          setIsOn(!isOn);
          onSwitch(!isOn);
        }
      }}
      className={`${
        isOn
          ? `${variant === "monochrome" ? "bg-fg" : "bg-primary"}`
          : "bg-bg-inactive"
        } ${sizes[size].track} ${styles} outline-primary relative shrink-0
        cursor-pointer rounded-full outline-offset-2 transition-colors
        duration-150 focus-visible:outline-2 disabled:cursor-not-allowed
        disabled:opacity-50`}
      {...props}
    >
      <div
        className={`${sizes[size][state]} ${thumbTransitions[state]}
          pointer-events-none absolute inset-y-1 rounded-full bg-white shadow-sm
          outline-none motion-reduce:transition-none`}
      ></div>
    </button>
  );
}

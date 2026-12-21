import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import Icon from "./Icon.jsx";

export default function InputBase({ type, styles = "", ...props }) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = type === "password";

  // Clicking on top padding inside the input makes the caret go at the beginning
  // but removing it makes the controls inside span across the input
  // TODO: revisit with a custom number input that doesn't need the padding
  const lineStyles =
    type === "number" ? "py-2" : "py-0 leading-10 md:leading-9";

  const input = (
    <input
      className={`${styles} ${lineStyles} ${isPassword ? "pe-12" : ""} autofill
        peer bg-bg-input border-border-strong
        hover:not-disabled:not-focus:border-border-hover focus:border-primary
        focus:ring-primary-focus disabled:text-fg-disabled
        disabled:border-border disabled:bg-bg-sunken aria-invalid:border-danger!
        aria-invalid:focus:ring-danger-focus w-full appearance-none rounded-lg
        border px-3 outline-hidden transition-[border-color,box-shadow]
        duration-150 ease-in-out focus:ring-3 md:text-sm dark:scheme-dark`}
      type={isPassword && isPasswordVisible ? "text" : type}
      {...props}
    />
  );

  if (!isPassword) return input;

  return (
    <div className="relative w-full">
      {input}
      <button
        type="button"
        aria-label={isPasswordVisible ? "Hide password" : "Show password"}
        aria-pressed={isPasswordVisible}
        className="absolute inset-e-4 top-1/2 -translate-y-1/2 cursor-pointer"
        onClick={() => setIsPasswordVisible((visible) => !visible)}
      >
        <Icon
          icon={ViewIcon}
          altIcon={ViewOffSlashIcon}
          showAlt={isPasswordVisible}
        />
      </button>
    </div>
  );
}

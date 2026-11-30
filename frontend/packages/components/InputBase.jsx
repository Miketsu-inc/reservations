import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { useAutofill } from "@reservations/lib";
import { useRef, useState } from "react";
import Icon from "./Icon.jsx";

export default function InputBase({
  id,
  name,
  type,
  value,
  styles,
  onChange,
  onBlur,
  onFocus,
  autoFocus = false,
  ...props
}) {
  const isTypePassword = type === "password";
  const [visible, setVisible] = useState(false);
  const inputRef = useRef();

  useAutofill(inputRef, onBlur);

  const input = (
    <input
      className={`${styles} ${isTypePassword ? "pr-12" : ""} autofill w-full
        appearance-none rounded-lg ps-3 pe-3 outline-hidden dark:scheme-dark`}
      id={id}
      type={isTypePassword ? (visible ? "text" : type) : type}
      value={value}
      name={name}
      onChange={onChange}
      onBlur={onBlur}
      onFocus={onFocus}
      ref={inputRef}
      autoFocus={autoFocus}
      {...props}
    />
  );

  if (!isTypePassword) return input;

  return (
    <div className="relative w-full">
      {input}
      {isTypePassword ? (
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute top-1/2 right-4 -translate-y-1/2 cursor-pointer"
          onClick={() => setVisible((current) => !current)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setVisible((current) => !current);
            }
          }}
        >
          <Icon icon={ViewIcon} altIcon={ViewOffSlashIcon} showAlt={visible} />
        </button>
      ) : (
        <></>
      )}
    </div>
  );
}

// TODO: Temporary solution to avoid import cycles until we decide wether to
// get rid of FloatingLabelInput and put these stylings on InputBase
export function StyledInputBase({ styles = "", ...props }) {
  // Clicking on top padding inside the input makes the carret go at the beginning
  // but removing it makes the controls inside span across the input
  // TODO: revisit with a custom number input that doesn't need the padding
  const lineStyles =
    props.type === "number" ? "py-2" : "py-0 leading-10 md:leading-9";

  return (
    <InputBase
      {...props}
      styles={`${styles} peer border bg-bg-input md:text-sm border-border-strong
        outline-hidden transition-[border-color,box-shadow] ease-in-out
        duration-150 hover:not-disabled:not-focus:border-border-hover
        focus:border-primary focus:ring-3 focus:ring-primary-focus
        aria-invalid:border-danger! aria-invalid:focus:ring-danger-focus
        disabled:text-fg-disabled disabled:border-border disabled:bg-bg-sunken
        ${lineStyles}`}
    />
  );
}

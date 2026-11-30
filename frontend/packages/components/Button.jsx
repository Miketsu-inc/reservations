import { LoaderIcon } from "@reservations/assets";
import { forwardRef, useContext, useEffect, useRef, useState } from "react";
import { FormContext } from "./useFormField.js";

const variants = {
  primary: `bg-primary text-fg-on-primary shadow-card border-transparent
    hover:not-disabled:bg-primary-hover active:not-disabled:bg-primary-active`,
  secondary: `bg-bg-input text-fg border-border-strong shadow-card
    hover:not-disabled:bg-hover`,
  danger: `bg-danger text-white shadow-card border-transparent
    hover:not-disabled:bg-danger-hover`,
};

const Button = forwardRef(function Button(
  {
    children,
    childSide = "left",
    name,
    type,
    styles,
    onClick,
    buttonText,
    isLoading,
    disabled,
    variant = "primary",
    ...props
  },
  ref
) {
  const form = useContext(FormContext);
  const isSubmitButton = type === "submit";
  const isBusy = isLoading || (form?.isSubmitting && isSubmitButton);
  const isBlocked = form?.isSubmitting && !isSubmitButton;

  const showLoading = useDelayedFlag(isBusy);
  const showBlocked = useDelayedFlag(isBlocked);
  const showDisabled = showLoading || showBlocked || disabled;

  const contentStyles = showLoading ? "opacity-0" : undefined;

  return (
    <button
      ref={ref}
      onClick={onClick}
      className={`${styles} ${variants[variant]} focus-visible:outline-primary
        relative flex items-center justify-center rounded-lg border
        focus-visible:outline-2 focus-visible:outline-offset-2
        ${childSide === "right" ? "flex-row-reverse" : ""}
        not-disabled:cursor-pointer
        ${showDisabled ? "opacity-50 transition-opacity duration-300" : ""}`}
      name={name}
      type={type}
      disabled={isBusy || isBlocked || showDisabled}
      aria-busy={isBusy || undefined}
      {...props}
    >
      {children ? (
        <>
          <span className={contentStyles}>{children}</span>
          <span className={contentStyles}>{buttonText}</span>
        </>
      ) : (
        <span className={contentStyles}>{buttonText}</span>
      )}
      {showLoading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <LoaderIcon styles="size-5" />
        </span>
      )}
    </button>
  );
});

const SHOW_DELAY_MS = 200;
const MIN_VISIBLE_MS = 500;

function useDelayedFlag(flag) {
  const value = Boolean(flag);
  const [isVisible, setIsVisible] = useState(false);
  const shownAtRef = useRef(0);

  useEffect(() => {
    if (value === isVisible) return;

    const delay = value
      ? SHOW_DELAY_MS
      : Math.max(MIN_VISIBLE_MS - (Date.now() - shownAtRef.current), 0);
    const timer = setTimeout(() => {
      shownAtRef.current = Date.now();
      setIsVisible(value);
    }, delay);

    return () => clearTimeout(timer);
  }, [value, isVisible]);

  return isVisible;
}

export default Button;

import { ArrowLeft01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { memo, useEffect, useRef, useState } from "react";
import { FieldMessage } from "./Form.jsx";
import { useFormField } from "./useFormField.js";
import Icon from "./Icon.jsx";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";

const itemHeight = 34;

export default function Select({
  id,
  name,
  validate,
  error,
  description,
  options = [],
  allOptions,
  value,
  onSelect,
  placeholder,
  labelText,
  required,
  styles,
  maxVisibleItems = 7,
  extraContent,
  onClose,
  emptyText,
  onOpenChange,
  disabled,
  dropDownSameWidth = true,
  showOnlyIcon = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(null);
  const [isUsingKeyboard, setIsUsingKeyboard] = useState(false);
  const [triggerWidth, setTriggerWidth] = useState(null);

  const containerRef = useRef(null);
  const dropDownListRef = useRef(null);

  const field = useFormField({
    id,
    name,
    type: "select",
    required: required !== false,
    validate,
    error,
    description,
    getValue: () => value,
  });

  const fullOptions = allOptions || options;
  const selectedOption = fullOptions.find((option) => option.value === value);
  //index should be from the actually rendered options
  const selectedIndex = options.findIndex((option) => option.value === value);

  function handleOpen() {
    setIsOpen(true);
    setHighlightedIndex(selectedIndex > -1 ? selectedIndex : 0);

    if (dropDownSameWidth && containerRef.current) {
      setTriggerWidth(containerRef.current.offsetWidth);
    }
    onOpenChange?.(true);
  }

  function handleSelect(option) {
    onSelect(option);
    field.onChange(option.value);
  }

  function handleClose() {
    setIsOpen(false);
    onClose?.();
    onOpenChange?.(false);
  }

  function handleKeyDown(e) {
    setIsUsingKeyboard(true);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isOpen) {
        handleOpen();
      } else if (isOpen && options[highlightedIndex]) {
        handleSelect(options[highlightedIndex]);
        handleClose();
      }
    } else if (e.key === "ArrowUp" && isOpen) {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === "ArrowDown" && isOpen) {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < options.length - 1 ? prev + 1 : prev
      );
    }
  }

  useEffect(() => {
    if (!isOpen || selectedIndex < 0) return;

    const timeout = setTimeout(() => {
      if (dropDownListRef.current?.children) {
        dropDownListRef.current.children[selectedIndex]?.scrollIntoView({
          block: "center",
          behavior: "smooth",
        });
      }
    }, 0);

    return () => clearTimeout(timeout);
  }, [isOpen, selectedIndex]);

  useEffect(() => {
    if (!isOpen || !isUsingKeyboard) return;

    const timeout = setTimeout(() => {
      if (dropDownListRef.current?.children[highlightedIndex]) {
        dropDownListRef.current.children[highlightedIndex].scrollIntoView({
          block: "center",
        });
      }
    }, 0);

    return () => clearTimeout(timeout);
  }, [highlightedIndex, isUsingKeyboard, isOpen]);

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        open ? handleOpen() : handleClose();
      }}
    >
      <div className={`w-full ${styles}`}>
        {labelText && (
          <label
            htmlFor={field.inputId}
            className="text-fg flex items-center gap-1 pb-1.5 text-sm"
          >
            {labelText}
            {required !== false && (
              <span
                aria-hidden="true"
                className="text-fg-danger text-base leading-none"
              >
                *
              </span>
            )}
          </label>
        )}
        <PopoverTrigger asChild id={field.inputId}>
          <button
            className={`${styles} bg-bg-input border-border-strong
              hover:not-disabled:not-focus-visible:not-data-popup-open:border-border-hover
              focus-visible:border-primary focus-visible:ring-primary-focus
              data-popup-open:border-primary data-popup-open:ring-primary-focus
              disabled:border-border disabled:bg-bg-sunken
              aria-invalid:border-danger!
              aria-invalid:focus-visible:ring-danger-subtle w-full min-w-fit
              rounded-lg border py-2 pr-2 pl-3 text-left outline-hidden
              transition-[border-color,box-shadow] duration-150
              focus-visible:ring-3 data-popup-open:ring-3 md:text-sm`}
            type="button"
            ref={containerRef}
            disabled={disabled}
            aria-invalid={field.error ? true : undefined}
            aria-describedby={field.describedBy}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`${selectedOption ? "text-fg" : "text-fg-muted"}
                  ${disabled ? "text-fg-disabled" : ""}`}
              >
                {!selectedOption ? (
                  placeholder
                ) : selectedOption.icon ? (
                  <span className="flex items-center gap-2">
                    <span className={"shrink-0"}>{selectedOption.icon}</span>
                    {!showOnlyIcon && (
                      <span className="truncate">{selectedOption.label}</span>
                    )}
                  </span>
                ) : (
                  selectedOption.label
                )}
              </span>
              <Icon
                icon={ArrowLeft01Icon}
                styles={`text-fg-muted transition-transform -rotate-90 shrink-0
                  ${isOpen ? "rotate-90" : ""} size-5`}
              />
            </div>
          </button>
        </PopoverTrigger>
        <FieldMessage field={field} />
      </div>
      <PopoverContent
        styles="p-0!"
        align={dropDownSameWidth ? "center" : "start"}
        onKeyDown={handleKeyDown}
        style={{
          width: dropDownSameWidth ? triggerWidth : "auto",
        }}
      >
        {extraContent && <div className="p-2">{extraContent}</div>}
        <ul
          role="listbox"
          ref={dropDownListRef}
          style={{
            maxHeight: itemHeight
              ? `${itemHeight * maxVisibleItems + 8}px`
              : "auto",
          }}
          className="overflow-x-hidden overflow-y-auto p-1 transition-all
            dark:scheme-dark"
          onMouseMove={() => {
            setIsUsingKeyboard(false);
            setHighlightedIndex(null);
          }}
        >
          {options.length === 0 ? (
            <li
              className="text-fg-muted px-4 py-6 text-center text-sm
                select-none"
            >
              {emptyText || "No results found"}
            </li>
          ) : (
            options.map((option, index) => (
              <SelectItem
                key={option.value}
                option={option}
                isSelected={value === option.value}
                isHighlighted={index === highlightedIndex}
                isUsingKeyboard={isUsingKeyboard}
                onSelect={handleSelect}
                handleClose={handleClose}
              />
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

const SelectItem = memo(
  ({
    option,
    isSelected,
    isHighlighted,
    isUsingKeyboard,
    onSelect,
    handleClose,
  }) => {
    return (
      <li
        onClick={() => {
          onSelect(option);
          handleClose();
        }}
        className={`${isHighlighted ? "bg-hover" : isUsingKeyboard ? "" : "hover:bg-hover"}
          text-fg cursor-pointer rounded-md py-1 pr-1 pl-2 select-none`}
        role="option"
        aria-selected={isSelected}
      >
        <div className="flex w-full items-center justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {option.icon && (
              <span className="flex shrink-0 items-center justify-center">
                {option.icon}
              </span>
            )}
            <span className="truncate">{option.label}</span>
          </div>
          {isSelected && (
            <Icon icon={Tick02Icon} styles="size-5 text-fg-primary shrink-0" />
          )}
        </div>
      </li>
    );
  }
);

SelectItem.displayName = "SelectItem";

import {
  defaultCountries,
  FlagImage,
  usePhoneInput,
} from "react-international-phone";
import { useState } from "react";
import ComboBox from "./ComboBox.jsx";
import { ErrorMessage } from "./Form.jsx";
import { StyledInputBase } from "./InputBase.jsx";
import { useFormField } from "./useFormField.js";

const countryOptions = defaultCountries.map(([name, iso2, dialCode]) => ({
  value: iso2,
  label: `${name} (+${dialCode})`,
  icon: <FlagImage iso2={iso2} size="24px" />,
}));

const supportedCountries = new Set(defaultCountries.map(([, iso2]) => iso2));

function getBrowserCountry(fallback = "hu") {
  const locales = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];

  for (const locale of locales) {
    try {
      const country = new Intl.Locale(locale).maximize().region?.toLowerCase();

      if (country && supportedCountries.has(country)) {
        return country;
      }
    } catch {
      // Ignore invalid or unsupported locale values.
    }
  }

  return fallback;
}

function toFieldValue(phone, country) {
  return phone === `+${country.dialCode}` || !/\d/.test(phone) ? "" : phone;
}

export default function Input({ type, ...props }) {
  if (type === "tel") {
    return <PhoneInput {...props} />;
  }

  return <StandardInput type={type} {...props} />;
}

function StandardInput({
  id,
  name,
  styles,
  labelText,
  inputData,
  value,
  required,
  children,
  childrenSide = "right",
  validate,
  error,
  onChange,
  "aria-describedby": ariaDescribedBy,
  ...props
}) {
  const field = useFormField({ id, name, validate, error });

  function handleChange(e) {
    inputData?.({
      name: name,
      value: e.target.value,
    });
    onChange?.(e);
    field.onChange(e.target.value);
  }

  return (
    <>
      <LabelWrapper labelText={labelText} required={required} field={field}>
        <div
          className={`${childrenSide !== "right" ? "flex-row-reverse" : "flex-row"}
            flex items-center`}
        >
          <StyledInputBase
            styles={`${styles} ${
              children &&
              (childrenSide === "right"
                ? "border-r-0 rounded-r-none"
                : "border-l-0 rounded-l-none")
              }`}
            id={field.inputId}
            name={name}
            onChange={handleChange}
            required={required === undefined ? true : required}
            onBlur={() => {}}
            value={value}
            aria-invalid={field.error ? true : undefined}
            aria-describedby={joinIds(field.describedBy, ariaDescribedBy)}
            {...props}
          />
          {children}
        </div>
      </LabelWrapper>
    </>
  );
}

function PhoneInput({
  id,
  name,
  styles,
  labelText,
  value,
  required,
  inputData,
  onOpenChange,
  disabled,
  validate,
  error,
  "aria-describedby": ariaDescribedBy,
  ...props
}) {
  // A lone "+" reaches the form as "", passing that back would reset the
  // input to the dial code before the user can type a new one
  const [isTypingDialCode, setIsTypingDialCode] = useState(false);
  const { inputValue, handlePhoneValueChange, phone, country, setCountry } =
    usePhoneInput({
      defaultCountry: getBrowserCountry(),
      value: isTypingDialCode && !value ? "+" : (value ?? ""),
      onChange: ({ phone, country }) => {
        // digits typed into an empty input would become the dial code
        if (phone === "") setCountry(country.iso2);

        const fieldValue = toFieldValue(phone, country);
        setIsTypingDialCode(phone === "+");

        inputData?.({ name, value: fieldValue }); // E.164 format: +36301234567
        // handlePhoneValueChange returns the previous value, so the form is
        // told about the new one from here
        field.onChange(fieldValue);
      },
    });

  const field = useFormField({
    id,
    name,
    validate,
    error,
    getValue: () => toFieldValue(phone, country),
  });

  return (
    <LabelWrapper labelText={labelText} required={required} field={field}>
      <div className="grid w-full grid-cols-[auto_1fr]">
        {/* Select puts these styles on its wrapper too */}
        <ComboBox
          styles={`flex h-full! w-fit! items-center rounded-r-none border-r-0
            py-0! ${field.error ? "border-danger!" : ""}`}
          value={country.iso2}
          options={countryOptions}
          onSelect={(option) => {
            setCountry(option.value);
          }}
          dropDownSameWidth={false}
          showOnlyIcon={true}
          onOpenChange={onOpenChange}
          disabled={disabled}
        />
        <StyledInputBase
          styles={`${styles ?? ""} rounded-l-none`}
          id={field.inputId}
          name={name}
          type="tel"
          value={inputValue}
          onChange={(e) => {
            // "+" starts a new international number, the library would
            // ignore it and read the country code as part of the old one
            const inserted = e.nativeEvent.data;
            if (inserted?.startsWith("+")) e.target.value = inserted;
            handlePhoneValueChange(e);
          }}
          onPaste={(e) => {
            if (e.clipboardData.getData("text").trim().startsWith("+")) {
              e.currentTarget.select();
            }
          }}
          required={required === undefined ? true : required}
          onBlur={() => {}}
          disabled={disabled}
          aria-invalid={field.error ? true : undefined}
          aria-describedby={joinIds(field.describedBy, ariaDescribedBy)}
          {...props}
        />
      </div>
    </LabelWrapper>
  );
}

function LabelWrapper({ labelText, required, field, children }) {
  return (
    <div className="flex w-full flex-col">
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
      {children}
      <ErrorMessage field={field} />
    </div>
  );
}

function joinIds(...ids) {
  return ids.filter(Boolean).join(" ") || undefined;
}

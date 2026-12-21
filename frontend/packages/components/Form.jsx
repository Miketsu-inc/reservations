import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import ServerError from "./ServerError.jsx";
import { FormContext } from "./useFormField.js";

const REQUIRED_MESSAGES = {
  email: "Enter an email address",
  password: "Enter a password",
  tel: "Enter a phone number",
  select: "Select an option",
  multiselect: "Select at least one option",
  date: "Pick a date",
  time: "Enter a time",
};

const TYPE_MESSAGES = {
  email: "Enter a valid email address",
  tel: "Enter a valid phone number",
  url: "Enter a valid URL",
};

// Match the backend's email and e164 rules. The browser's email check accepts
// a domain without a dot, and the phone is checked as its E.164 value, not
// the formatted text in the input.
const FORMAT_PATTERNS = {
  email: /^\S+@\S+\.\S+$/,
  tel: /^\+[1-9]\d{7,14}$/,
};

const DEFAULT_SERVER_ERROR = "Something went wrong, try again.";
const NETWORK_ERROR =
  "Something went wrong. Check your connection and try again.";

const EMPTY_ERRORS = { fieldErrors: {}, serverFieldErrors: {} };

export default function Form({
  onSubmit,
  onInvalid,
  serverErrors,
  children,
  ...props
}) {
  const formRef = useRef();
  const formErrorRef = useRef();
  const fieldsRef = useRef(new Map());
  const isSubmittingRef = useRef(false);
  const [errors, setErrors] = useState(EMPTY_ERRORS);
  const [formError, setFormError] = useState();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function getFields() {
    return [...fieldsRef.current.entries()]
      .map(([name, field]) => ({
        ...field,
        name,
        input: document.getElementById(field.id),
      }))
      .filter((field) => field.input)
      .sort((a, b) =>
        a.input.compareDocumentPosition(b.input) &
        Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1
      );
  }

  function getValues(fields) {
    const values = Object.fromEntries(new FormData(formRef.current));

    for (const field of fields) {
      if (field.getValue && !field.input.matches(":disabled"))
        values[field.name] = field.getValue();
    }

    return values;
  }

  function register(name, field) {
    fieldsRef.current.set(name, field);

    return () => {
      if (fieldsRef.current.get(name) === field) {
        fieldsRef.current.delete(name);
      }
    };
  }

  function handleFieldChange(name, value) {
    const hasShownErrors =
      Object.keys(errors.fieldErrors).length > 0 ||
      name in errors.serverFieldErrors;
    if (!hasShownErrors) return;

    const fields = getFields();
    const values = { ...getValues(fields), [name]: value };

    setErrors((prev) => revalidateOnChange(prev, name, fields, values));
  }

  function revealFields(names) {
    if (onInvalid) flushSync(() => onInvalid(names));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    const fields = getFields();
    const values = getValues(fields);
    const fieldErrors = validateOnSubmit(fields, values);

    // flushSync so aria-invalid and the message are in place before focus
    // moves, otherwise screen readers announce the field without its error
    flushSync(() => {
      setErrors({ fieldErrors, serverFieldErrors: {} });
      setFormError();
    });

    const invalidFields = fields.filter(
      (field) => fieldErrors[field.name] || field.error
    );
    if (invalidFields.length > 0) {
      revealFields(invalidFields.map((field) => field.name));
      invalidFields[0].input.focus();
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      const { field, message } = resolveServerError(
        err,
        serverErrors,
        fields.map((field) => field.name)
      );

      if (field) {
        flushSync(() => {
          setErrors({
            fieldErrors: {},
            serverFieldErrors: { [field]: message },
          });
        });
        revealFields([field]);
        fields.find((f) => f.name === field).input.focus();
      } else {
        if (!err?.code) console.error(err);

        flushSync(() => setFormError(message));
        formErrorRef.current?.scrollIntoView({ block: "nearest" });
        formErrorRef.current?.focus({ preventScroll: true });
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const context = {
    isSubmitting,
    register,
    onFieldChange: handleFieldChange,
    getError: (name) =>
      errors.serverFieldErrors[name] ?? errors.fieldErrors[name],
  };

  return (
    <FormContext value={context}>
      <form ref={formRef} noValidate onSubmit={handleSubmit} {...props}>
        <ServerError
          ref={formErrorRef}
          tabIndex={-1}
          error={formError}
          styles="outline-hidden"
        />
        {children}
      </form>
    </FormContext>
  );
}

// The label, the field and its error. A field that isn't a native input can
// pass onLabelClick, since clicking a label only focuses native inputs.
export function LabelWrapper({
  labelText,
  required,
  field,
  onLabelClick,
  styles = "",
  children,
}) {
  return (
    <div className={`flex w-full flex-col ${styles}`}>
      {labelText && (
        <label
          id={`${field.inputId}-label`}
          htmlFor={field.inputId}
          className="text-fg flex items-center gap-1 pb-1.5 text-sm"
          onClick={onLabelClick}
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

export function ErrorMessage({ field }) {
  if (!field.error) return null;

  return (
    <p id={field.errorId} className="text-fg-danger mt-1 text-sm">
      {field.error}
    </p>
  );
}

function isNativeControl(input) {
  return (
    input instanceof HTMLInputElement ||
    input instanceof HTMLTextAreaElement ||
    input instanceof HTMLSelectElement
  );
}

function isEmptyValue(value) {
  return (
    value == null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function getCustomFieldMessage(field, value) {
  if (field.required && isEmptyValue(value)) {
    return REQUIRED_MESSAGES[field.type] ?? "This field is required";
  }

  return undefined;
}

function getDefaultMessage(input, fieldValue) {
  if (!input) return undefined;

  const { validity = {}, type, value = "" } = input;
  const formatPattern = FORMAT_PATTERNS[type];
  // The phone input shows its prefilled dial code while its value is empty
  const checkedValue = fieldValue ?? value;

  if (validity.valueMissing || (input.required && checkedValue === "")) {
    return REQUIRED_MESSAGES[type] ?? "This field is required";
  }

  if (
    validity.typeMismatch ||
    (formatPattern && checkedValue && !formatPattern.test(checkedValue))
  ) {
    return TYPE_MESSAGES[type] ?? "Enter a valid value";
  }

  // tooShort and tooLong are only reported after a user edit, so prefilled
  // values would slip through without checking the length by hand
  if (validity.tooShort || (value && value.length < input.minLength)) {
    return `Use at least ${input.minLength} characters`;
  }

  if (
    validity.tooLong ||
    (input.maxLength >= 0 && value.length > input.maxLength)
  ) {
    return `Use at most ${input.maxLength} characters`;
  }

  if (validity.patternMismatch) {
    return TYPE_MESSAGES[type] ?? (input.title || "Use the requested format");
  }

  if (validity.rangeUnderflow) return `Enter ${input.min} or more`;
  if (validity.rangeOverflow) return `Enter ${input.max} or less`;

  // steps like 1, 0.1 or 0.01 limit the number of decimals
  if (validity.stepMismatch && /^(1|0\.0*1)$/.test(input.step)) {
    const decimals = input.step.split(".")[1]?.length ?? 0;
    return decimals === 0
      ? "Enter a whole number"
      : `Use at most ${decimals} decimals`;
  }

  if (validity.valid === false) {
    return input.validationMessage || "Enter a valid value";
  }

  return undefined;
}

function getFieldError(field, values) {
  const isNative = isNativeControl(field.input);

  // Custom fields are buttons, which never take part in constraint
  // validation, so they only check disabled
  if (isNative ? !field.input.willValidate : field.input.matches(":disabled")) {
    return undefined;
  }

  const value = values[field.name];

  return (
    field.validate?.(value, values) ||
    (isNative
      ? getDefaultMessage(field.input, value)
      : getCustomFieldMessage(field, value))
  );
}

function validateOnSubmit(fields, values) {
  const fieldErrors = {};

  for (const field of fields) {
    const message = getFieldError(field, values);
    if (message) fieldErrors[field.name] = message;
  }

  return fieldErrors;
}

function revalidateOnChange(state, name, fields, values) {
  const { [name]: serverError, ...serverFieldErrors } = state.serverFieldErrors;
  const shown = new Set(Object.keys(state.fieldErrors));
  if (serverError) shown.add(name);

  const fieldErrors = {};
  for (const field of fields) {
    if (!shown.has(field.name)) continue;

    const message = getFieldError(field, values);
    if (message) fieldErrors[field.name] = message;
  }

  return { fieldErrors, serverFieldErrors };
}

function resolveServerError(error, serverErrors = {}, fieldNames = []) {
  const mapped = error?.code ? serverErrors[error.code] : undefined;

  if (mapped) {
    const field = fieldNames.includes(mapped.field) ? mapped.field : undefined;
    return { field, message: mapped.message };
  }

  if (error?.code) {
    return { message: error.message || DEFAULT_SERVER_ERROR };
  }

  return { message: NETWORK_ERROR };
}

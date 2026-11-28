import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import ServerError from "./ServerError.jsx";

const FormContext = createContext(null);

const REQUIRED_MESSAGES = {
  email: "Enter your email address",
  password: "Enter your password",
  tel: "Enter your phone number",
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

export default function Form({ onSubmit, serverErrors, children, ...props }) {
  const formRef = useRef();
  const formErrorRef = useRef();
  const fieldsRef = useRef(new Map());
  const isSubmittingRef = useRef(false);
  const [errors, setErrors] = useState(EMPTY_ERRORS);
  const [formError, setFormError] = useState();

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

    // Fields can hold a different value than their input shows, like the
    // phone input's E.164 number
    for (const field of fields) {
      if (field.getValue && field.name in values)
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

    const firstInvalid = fields.find(
      (field) => fieldErrors[field.name] || field.error
    );
    if (firstInvalid) {
      firstInvalid.input.focus();
      return;
    }

    isSubmittingRef.current = true;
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
        fields.find((f) => f.name === field).input.focus();
      } else {
        if (!err?.code) console.error(err);

        flushSync(() => setFormError(message));
        // Long forms and scrolled modals could leave it out of view
        formErrorRef.current?.scrollIntoView({ block: "nearest" });
        formErrorRef.current?.focus({ preventScroll: true });
      }
    } finally {
      isSubmittingRef.current = false;
    }
  }

  const context = {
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

// Wires an input into the surrounding Form, and works on its own outside of
// one, where only the error prop can make it invalid
export function useFormField({
  id,
  name,
  validate,
  error,
  description,
  getValue,
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const descriptionId = `${inputId}-description`;
  const form = useContext(FormContext);

  useEffect(() => {
    if (!form || !name) return;

    return form.register(name, { id: inputId, validate, error, getValue });
  });

  const message = error || (name ? form?.getError(name) : undefined);

  return {
    inputId,
    error: message,
    errorId,
    description,
    descriptionId,
    describedBy: message ? errorId : description ? descriptionId : undefined,
    onChange: (value) => {
      if (form && name) form.onFieldChange(name, value);
    },
  };
}

function getDefaultMessage(input, fieldValue) {
  if (!input) return undefined;

  const { validity = {}, type, value = "" } = input;
  const formatPattern = FORMAT_PATTERNS[type];

  if (validity.valueMissing) {
    return REQUIRED_MESSAGES[type] ?? "This field is required";
  }

  if (
    validity.typeMismatch ||
    (formatPattern && value && !formatPattern.test(fieldValue ?? value))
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

  if (validity.valid === false) {
    return input.validationMessage || "Enter a valid value";
  }

  return undefined;
}

// field: { name, input, validate }
function getFieldError(field, values) {
  // The browser skips disabled and readonly fields, so do we
  if (field.input?.willValidate === false) return undefined;

  return (
    field.validate?.(values[field.name], values) ||
    getDefaultMessage(field.input, values[field.name])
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

// Only fields that already show an error are re-checked, so nothing appears
// while the user types for the first time. Every shown field is re-checked,
// not just the edited one, as validate can compare fields.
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
    // A field that isn't in this form can't show it, so fall back to the top
    const field = fieldNames.includes(mapped.field) ? mapped.field : undefined;
    return { field, message: mapped.message };
  }

  if (error?.code) {
    return { message: error.message || DEFAULT_SERVER_ERROR };
  }

  return { message: NETWORK_ERROR };
}

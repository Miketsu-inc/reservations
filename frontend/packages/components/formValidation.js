const REQUIRED_MESSAGES = {
  email: "Enter your email address",
  password: "Enter your password",
  tel: "Enter your phone number",
};

const TYPE_MESSAGES = {
  email: "Enter a valid email address",
  url: "Enter a valid URL",
};

export const DEFAULT_SERVER_ERROR = "Something went wrong, try again.";
export const NETWORK_ERROR =
  "Something went wrong. Check your connection and try again.";

export function getDefaultMessage(input) {
  if (!input) return undefined;

  const { validity = {}, type, value = "" } = input;

  if (validity.valueMissing) {
    return REQUIRED_MESSAGES[type] ?? "This field is required";
  }

  if (validity.typeMismatch) {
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
export function getFieldError(field, values) {
  // The browser skips disabled and readonly fields, so do we
  if (field.input?.willValidate === false) return undefined;

  return (
    field.validate?.(values[field.name], values) ||
    getDefaultMessage(field.input)
  );
}

export function validateOnSubmit(fields, values) {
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
export function revalidateOnChange(state, name, fields, values) {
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

export function resolveServerError(error, serverErrors = {}, fieldNames = []) {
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

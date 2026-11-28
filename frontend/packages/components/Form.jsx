import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  resolveServerError,
  revalidateOnChange,
  validateOnSubmit,
} from "./formValidation.js";
import ServerError from "./ServerError.jsx";

const FormContext = createContext(null);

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

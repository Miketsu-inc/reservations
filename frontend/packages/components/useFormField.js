import { createContext, useContext, useEffect, useId } from "react";

export const FormContext = createContext(null);

// Wires an input into the surrounding Form, and works on its own outside of
// one, where only the error prop can make it invalid. Fields without a native
// input, like Select, pass their type and required, and the element with
// their id is the one that gets focus.
export function useFormField({
  id,
  name,
  type,
  required,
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

    return form.register(name, {
      id: inputId,
      type,
      required,
      validate,
      error,
      getValue,
    });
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

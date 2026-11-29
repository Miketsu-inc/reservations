import { FieldMessage } from "./Form.jsx";
import { useFormField } from "./useFormField.js";

export default function Textarea({
  id,
  name,
  styles,
  labelText,
  inputData,
  value,
  required,
  maxLength,
  description,
  validate,
  error,
  onChange,
  ...props
}) {
  const field = useFormField({ id, name, validate, error, description });

  function handleChange(e) {
    inputData?.({
      name: name,
      value: e.target.value,
    });
    onChange?.(e);
    field.onChange(e.target.value);
  }

  return (
    <div className="flex w-full flex-1 flex-col">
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
      <textarea
        id={field.inputId}
        name={name}
        maxLength={maxLength}
        className={`${styles} bg-bg-input border-border-strong
          hover:not-disabled:not-focus:border-border-hover focus:border-primary
          focus:ring-primary-focus disabled:text-fg-disabled
          disabled:border-border disabled:bg-bg-sunken
          aria-invalid:border-danger! aria-invalid:focus:ring-danger-subtle
          resize-none rounded-lg border outline-hidden
          transition-[border-color,box-shadow] duration-150 ease-in-out
          focus:ring-3 md:text-sm dark:scheme-dark`}
        onChange={handleChange}
        required={required === undefined ? true : required}
        value={value}
        aria-invalid={field.error ? true : undefined}
        aria-describedby={field.describedBy}
        {...props}
      />
      {maxLength && (
        <div className="flex justify-end pt-1">
          <span className="text-fg-muted text-xs">
            {value?.length || 0} / {maxLength}
          </span>
        </div>
      )}
      <FieldMessage field={field} />
    </div>
  );
}

import { useId, useState } from "react";

// A labelled form control with a message line (error, or hint when there is no error).
//   <FormField label="Email" name="email" type="email" ... />                   input (default)
//   <FormField as="textarea" rows={6} counter={{ current: 12, max: 5000 }} />   multi-line text
//   <FormField as="select"><option value="a">A</option></FormField>             dropdown
// Password fields get a Show/Hide button. The message is linked to the control for screen readers.
function FormField({
  label,
  name,
  as = "input",
  type = "text",
  value,
  onChange,
  error,
  hint,
  counter,
  required = false,
  autoComplete,
  children,
  ...controlProps
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = as === "input" && type === "password";
  const message = error || hint;

  const props = {
    id,
    name,
    value,
    onChange,
    autoComplete,
    "aria-required": required || undefined,
    "aria-invalid": error ? "true" : undefined,
    "aria-describedby": message ? messageId : undefined,
    className: `block w-full rounded-lg border bg-white px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
      isPassword ? "pr-16" : ""
    } ${
      error
        ? "border-red-500 focus:border-red-500 focus:ring-red-200"
        : "border-slate-300 focus:border-brand-600 focus:ring-brand-200"
    }`,
    ...controlProps,
  };

  let control;
  if (as === "textarea") {
    control = <textarea rows={5} {...props} />;
  } else if (as === "select") {
    control = <select {...props}>{children}</select>;
  } else {
    control = (
      <input type={isPassword && showPassword ? "text" : type} {...props} />
    );
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
        {!required && (
          <span className="font-normal text-slate-400"> (optional)</span>
        )}
      </label>

      <div className="relative mt-1">
        {control}

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 rounded-r-lg px-3 text-xs font-medium text-slate-500 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        )}
      </div>

      {(message || counter) && (
        <div className="mt-1 flex items-start justify-between gap-3">
          {message ? (
            <p
              id={messageId}
              role={error ? "alert" : undefined}
              className={`text-sm ${error ? "text-red-600" : "text-slate-500"}`}
            >
              {message}
            </p>
          ) : (
            <span />
          )}

          {counter && (
            <span
              aria-hidden="true"
              className={`shrink-0 text-xs ${counter.current > counter.max ? "text-red-600" : "text-slate-400"}`}
            >
              {counter.current}/{counter.max}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default FormField;

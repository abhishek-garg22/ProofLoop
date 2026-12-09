import { useId, useState } from "react";

// A labelled input with an error/hint message line. Password fields get a Show/Hide button.
// The error message is linked to the input for screen readers.
function FormField({
  label,
  name,
  type = "text",
  value,
  onChange,
  error,
  hint,
  required = false,
  autoComplete,
  ...inputProps
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";
  const message = error || hint;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
        {!required && (
          <span className="font-normal text-slate-400"> (optional)</span>
        )}
      </label>

      <div className="relative mt-1">
        <input
          id={id}
          name={name}
          type={isPassword && showPassword ? "text" : type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-required={required || undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`block w-full rounded-lg border bg-white px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 ${
            isPassword ? "pr-16" : ""
          } ${
            error
              ? "border-red-500 focus:border-red-500 focus:ring-red-200"
              : "border-slate-300 focus:border-brand-600 focus:ring-brand-200"
          }`}
          {...inputProps}
        />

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

      {message && (
        <p
          id={messageId}
          role={error ? "alert" : undefined}
          className={`mt-1 text-sm ${error ? "text-red-600" : "text-slate-500"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}

export default FormField;

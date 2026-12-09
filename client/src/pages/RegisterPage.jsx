import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthLayout from "../components/AuthLayout";
import FormField from "../components/ui/FormField";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import { validateRegistrationForm } from "../utils/validators";
import { splitApiError } from "../utils/errors";

const ACCOUNT_TYPES = [
  {
    value: "customer",
    title: "Customer",
    description: "I am looking for a service.",
  },
  {
    value: "worker",
    title: "Service provider",
    description: "I offer a service.",
  },
];

// Fields the server can report errors for (confirmPassword is only checked in the browser).
const SERVER_FIELDS = [
  "name",
  "email",
  "password",
  "phone",
  "city",
  "profession",
  "experienceYears",
];

const initialValues = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  phone: "",
  city: "",
  profession: "",
  experienceYears: "",
};

function RegisterPage() {
  const { registerCustomer, registerWorker } = useAuth();
  const [accountType, setAccountType] = useState("customer");
  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isWorker = accountType === "worker";

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleAccountTypeChange = (event) => {
    setAccountType(event.target.value);
    setFieldErrors({});
    setFormError("");
  };

  // Moves the keyboard focus to a field so the user lands on the first problem.
  const focusField = (form, name) => form.elements.namedItem(name)?.focus();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError("");

    const errors = validateRegistrationForm(values, accountType);
    setFieldErrors(errors);

    const firstInvalidField = Object.keys(errors)[0];
    if (firstInvalidField) {
      focusField(form, firstInvalidField);
      return;
    }

    setSubmitting(true);
    try {
      const account = {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      };

      if (isWorker) {
        const workerAccount = {
          ...account,
          phone: values.phone.trim(),
          city: values.city.trim(),
          profession: values.profession.trim(),
        };

        const experience = values.experienceYears.trim();
        if (experience !== "") {
          workerAccount.experienceYears = Number(experience);
        }

        await registerWorker(workerAccount);
      } else {
        await registerCustomer(account);
      }
      // Success: PublicOnlyRoute redirects to the dashboard.
    } catch (err) {
      const { fieldErrors: serverFieldErrors, formError: serverFormError } =
        splitApiError(err, SERVER_FIELDS);
      setFieldErrors(serverFieldErrors);
      setFormError(serverFormError);

      const firstServerField = Object.keys(serverFieldErrors)[0];
      if (firstServerField) focusField(form, firstServerField);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Choose your account type and fill in your details."
      footer={
        <p>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-brand-700 underline hover:text-brand-600"
          >
            Log in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert variant="error">{formError}</Alert>}

        <fieldset>
          <legend className="text-sm font-medium text-slate-700">
            Account type
          </legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {ACCOUNT_TYPES.map((type) => {
              const selected = accountType === type.value;

              return (
                <label
                  key={type.value}
                  className={`cursor-pointer rounded-lg border p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600 ${
                    selected
                      ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600"
                      : "border-slate-300 bg-white hover:border-slate-400"
                  }`}
                >
                  <input
                    type="radio"
                    name="accountType"
                    value={type.value}
                    checked={selected}
                    onChange={handleAccountTypeChange}
                    className="sr-only"
                  />
                  <span className="block text-sm font-semibold text-slate-900">
                    {type.title}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {type.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <FormField
          label="Full name"
          name="name"
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          error={fieldErrors.name}
          required
        />

        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={handleChange}
          error={fieldErrors.email}
          required
        />

        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          error={fieldErrors.password}
          hint="At least 8 characters, with a letter and a number."
          required
        />

        <FormField
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={handleChange}
          error={fieldErrors.confirmPassword}
          required
        />

        {isWorker && (
          <div className="space-y-5 border-t border-slate-200 pt-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Service provider details
            </h2>

            <FormField
              label="Phone number"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={values.phone}
              onChange={handleChange}
              error={fieldErrors.phone}
              required
            />

            <FormField
              label="City"
              name="city"
              autoComplete="address-level2"
              value={values.city}
              onChange={handleChange}
              error={fieldErrors.city}
              required
            />

            <FormField
              label="Profession"
              name="profession"
              value={values.profession}
              onChange={handleChange}
              error={fieldErrors.profession}
              hint="For example: Electrician, Plumber, Tutor."
              required
            />

            <FormField
              label="Years of experience"
              name="experienceYears"
              inputMode="numeric"
              maxLength={2}
              value={values.experienceYears}
              onChange={handleChange}
              error={fieldErrors.experienceYears}
            />
          </div>
        )}

        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default RegisterPage;

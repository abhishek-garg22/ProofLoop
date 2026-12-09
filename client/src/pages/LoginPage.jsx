import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthLayout from "../components/AuthLayout";
import FormField from "../components/ui/FormField";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import { validateLoginForm } from "../utils/validators";
import { splitApiError } from "../utils/errors";

const FIELDS = ["email", "password"];

function LoginPage() {
  const { login, notice, clearNotice } = useAuth();
  const [values, setValues] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined })); // clear this field's error while typing
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    clearNotice();

    const errors = validateLoginForm(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await login({ email: values.email.trim(), password: values.password });
      // Success: PublicOnlyRoute redirects to the page the visitor wanted, or the dashboard.
    } catch (err) {
      const { fieldErrors: serverFieldErrors, formError: serverFormError } =
        splitApiError(err, FIELDS);
      setFieldErrors(serverFieldErrors);
      setFormError(serverFormError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to your ProofLoop account."
      footer={
        <p>
          New to ProofLoop?{" "}
          <Link
            to="/register"
            className="font-medium text-brand-700 underline hover:text-brand-600"
          >
            Create an account
          </Link>
          <span aria-hidden="true"> · </span>
          <Link
            to="/status"
            className="font-medium text-brand-700 underline hover:text-brand-600"
          >
            System status
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {notice && <Alert variant="warning">{notice}</Alert>}
        {formError && <Alert variant="error">{formError}</Alert>}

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
          autoComplete="current-password"
          value={values.password}
          onChange={handleChange}
          error={fieldErrors.password}
          required
        />

        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? "Logging in..." : "Log in"}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;

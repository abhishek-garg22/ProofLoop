import { useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import SkillsInput from "./SkillsInput";
import {
  JOB_CATEGORIES,
  JOB_CURRENCIES,
  JOB_LIMITS,
  tomorrowUtc,
} from "../../utils/jobOptions";
import {
  EMPTY_JOB_FORM,
  JOB_FORM_FIELDS,
  splitJobApiError,
  validateJobForm,
} from "../../utils/jobValidators";

function FormSection({ title, description, children }) {
  return (
    <section className="grid gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
      <div className="space-y-5 lg:col-span-2">{children}</div>
    </section>
  );
}

// Props:
//   initialValues        form values to start from (defaults to an empty form)
//   lockedFields         form field names that cannot be edited (disabled, with `lockedReason`)
//   validateOnlyChanged  when editing: only check fields the user actually changed, because the
//                        server only checks the fields it receives
//   onSubmit             async (values) => void. Throw the ApiRequestError to show server errors here
//   cancelTo             where the Cancel button goes
function JobForm({
  initialValues = EMPTY_JOB_FORM,
  lockedFields = [],
  lockedReason = "",
  validateOnlyChanged = false,
  submitLabel = "Save as draft",
  submittingLabel = "Saving...",
  cancelTo,
  onSubmit,
}) {
  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isLocked = (field) => lockedFields.includes(field);
  const lockedHint = (field) => (isLocked(field) ? lockedReason : undefined);
  const activeFields = JOB_FORM_FIELDS.filter((field) => !isLocked(field));
  const minDeadline = tomorrowUtc();

  const hasChanged = (field) =>
    JSON.stringify(values[field]) !== JSON.stringify(initialValues[field]);

  const setField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleChange = (event) =>
    setField(event.target.name, event.target.value);

  // Moves the keyboard focus to a field so the user lands on the first problem.
  const focusField = (form, name) => form.elements.namedItem(name)?.focus();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError("");

    const fieldsToCheck = validateOnlyChanged
      ? activeFields.filter(hasChanged)
      : activeFields;
    const errors = validateJobForm(values, fieldsToCheck);
    setFieldErrors(errors);

    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      focusField(form, firstInvalid);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      const { fieldErrors: serverFieldErrors, formError: serverFormError } =
        splitJobApiError(err);
      setFieldErrors(serverFieldErrors);
      setFormError(serverFormError);

      const firstServerField = Object.keys(serverFieldErrors)[0];
      if (firstServerField) focusField(form, firstServerField);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && <Alert variant="error">{formError}</Alert>}

      <FormSection
        title="Basics"
        description="What needs to be done, in a few clear words."
      >
        <FormField
          label="Job title"
          name="title"
          value={values.title}
          onChange={handleChange}
          error={fieldErrors.title}
          hint={
            lockedHint("title") ??
            `A short, specific headline (${JOB_LIMITS.TITLE_MIN} to ${JOB_LIMITS.TITLE_MAX} characters).`
          }
          disabled={isLocked("title")}
          required
        />

        <FormField
          label="Category"
          name="category"
          as="select"
          value={values.category}
          onChange={handleChange}
          error={fieldErrors.category}
          hint={lockedHint("category")}
          disabled={isLocked("category")}
          required
        >
          <option value="">Choose a category</option>
          {JOB_CATEGORIES.map((category) => (
            <option key={category.value} value={category.value}>
              {category.label}
            </option>
          ))}
        </FormField>

        <FormField
          label="Description"
          name="description"
          as="textarea"
          rows={8}
          value={values.description}
          onChange={handleChange}
          error={fieldErrors.description}
          hint={
            lockedHint("description") ??
            "Describe the work, the result you expect and anything workers should know."
          }
          counter={{
            current: values.description.length,
            max: JOB_LIMITS.DESCRIPTION_MAX,
          }}
          disabled={isLocked("description")}
          required
        />
      </FormSection>

      <FormSection
        title="Skills"
        description="The abilities a worker needs for this job."
      >
        <SkillsInput
          value={values.skills}
          onChange={(skills) => setField("skills", skills)}
          error={fieldErrors.skills}
          hint={
            lockedHint("skills") ??
            "Press Enter or comma after each skill, for example: react, figma, node.js."
          }
          disabled={isLocked("skills")}
          required
        />
      </FormSection>

      <FormSection
        title="Budget and deadline"
        description="What you plan to spend and when you need the work done."
      >
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <FormField
              label="Budget"
              name="budgetAmount"
              value={values.budgetAmount}
              onChange={handleChange}
              error={fieldErrors.budgetAmount}
              hint={
                lockedHint("budgetAmount") ?? "The total budget for this job."
              }
              inputMode="decimal"
              autoComplete="off"
              placeholder="500"
              disabled={isLocked("budgetAmount")}
              required
            />
          </div>
          <FormField
            label="Currency"
            name="budgetCurrency"
            as="select"
            value={values.budgetCurrency}
            onChange={handleChange}
            error={fieldErrors.budgetCurrency}
            disabled={isLocked("budgetCurrency")}
            required
          >
            {JOB_CURRENCIES.map((currency) => (
              <option key={currency.value} value={currency.value}>
                {currency.label}
              </option>
            ))}
          </FormField>
        </div>

        <FormField
          label="Deadline"
          name="deadline"
          type="date"
          min={minDeadline}
          value={values.deadline}
          onChange={handleChange}
          error={fieldErrors.deadline}
          hint={lockedHint("deadline") ?? "Must be a future date."}
          disabled={isLocked("deadline")}
          required
        />
      </FormSection>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {cancelTo && (
          <Button as={Link} to={cancelTo} variant="secondary">
            Cancel
          </Button>
        )}
        <Button type="submit" loading={submitting}>
          {submitting ? submittingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}

export default JobForm;

import { useState } from "react";
import Button from "../ui/Button";
import { JOB_CATEGORIES, JOB_CURRENCIES } from "../../utils/jobOptions";
import {
  SEARCH_MAX_LENGTH,
  getSorts,
  validateFilterForm,
} from "../../utils/jobFilters";

const CONTROL =
  "mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2";
const CONTROL_OK =
  "border-slate-300 focus:border-brand-600 focus:ring-brand-200";
const CONTROL_ERROR = "border-red-500 focus:border-red-500 focus:ring-red-200";

function Field({ label, error, className = "", children }) {
  return (
    <div className={className}>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        {children}
      </label>
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function JobFilters({ variant, applied, active, onApply, onClear }) {
  const isBrowse = variant === "browse";
  const [values, setValues] = useState(applied);
  const [errors, setErrors] = useState({});

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const next = { ...values, q: values.q.trim() };
    if (isBrowse) next.skill = values.skill.trim().toLowerCase();

    const found = validateFilterForm(next, variant);
    setErrors(found);

    if (Object.keys(found).length === 0) {
      onApply(next);
    }
  };

  const controlClass = (field) =>
    `${CONTROL} ${errors[field] ? CONTROL_ERROR : CONTROL_OK}`;

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      noValidate
      className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Search" error={errors.q} className="sm:col-span-2">
          <input
            type="search"
            name="q"
            value={values.q}
            onChange={handleChange}
            maxLength={SEARCH_MAX_LENGTH + 20}
            placeholder={
              isBrowse ? "Title, description or skill" : "Title or description"
            }
            className={controlClass("q")}
          />
        </Field>

        <Field label="Category">
          <select
            name="category"
            value={values.category}
            onChange={handleChange}
            className={controlClass("category")}
          >
            <option value="">All categories</option>
            {JOB_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Sort by">
          <select
            name="sort"
            value={values.sort}
            onChange={handleChange}
            className={controlClass("sort")}
          >
            {getSorts(variant).map((sort) => (
              <option key={sort.value} value={sort.value}>
                {sort.label}
              </option>
            ))}
          </select>
        </Field>

        {isBrowse && (
          <>
            <Field label="Currency" error={errors.currency}>
              <select
                name="currency"
                value={values.currency}
                onChange={handleChange}
                className={controlClass("currency")}
              >
                <option value="">Any</option>
                {JOB_CURRENCIES.map((currency) => (
                  <option key={currency.value} value={currency.value}>
                    {currency.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Min budget" error={errors.minBudget}>
              <input
                type="text"
                inputMode="decimal"
                name="minBudget"
                value={values.minBudget}
                onChange={handleChange}
                placeholder="0"
                className={controlClass("minBudget")}
              />
            </Field>

            <Field label="Max budget" error={errors.maxBudget}>
              <input
                type="text"
                inputMode="decimal"
                name="maxBudget"
                value={values.maxBudget}
                onChange={handleChange}
                placeholder="No limit"
                className={controlClass("maxBudget")}
              />
            </Field>

            <Field label="Skill" error={errors.skill}>
              <input
                type="text"
                name="skill"
                value={values.skill}
                onChange={handleChange}
                placeholder="e.g. react"
                className={controlClass("skill")}
              />
            </Field>
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="submit">Apply</Button>
        {active && (
          <Button variant="ghost" onClick={onClear}>
            Clear all
          </Button>
        )}
      </div>
    </form>
  );
}

export default JobFilters;

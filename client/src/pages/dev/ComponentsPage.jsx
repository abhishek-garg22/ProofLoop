import { useState } from "react";
import { getHealth } from "../../services/api";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import FormField from "../../components/ui/FormField";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import {
  JOB_CATEGORIES,
  JOB_CURRENCIES,
  JOB_STATUSES,
  formatBudget,
  formatDate,
  formatDeadline,
  getDeadlineInfo,
  tomorrowUtc,
} from "../../utils/jobOptions";

// A style reference that is only available while developing (see App.jsx).
// It shows every shared component so the design can be checked in one place.

const TOTAL_ITEMS = 47;
const PAGE_SIZE = 10;

// Time-dependent sample values are computed once when this file loads, NOT while a
// component renders: React expects rendering to give the same result every time.
const SAMPLE_NOW = new Date().toISOString();
const SAMPLE_TOMORROW = `${tomorrowUtc()}T00:00:00.000Z`;

function Section({ title, description, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {description && (
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      )}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ComponentsPage() {
  const toast = useToast();
  const health = useFetch(getHealth, "health");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // null, "primary" or "danger"
  const [dialogLoading, setDialogLoading] = useState(false);
  const [fields, setFields] = useState({
    title: "",
    description: "",
    category: "",
    currency: "USD",
  });

  const totalPages = Math.ceil(TOTAL_ITEMS / PAGE_SIZE);
  const pagination = {
    page,
    limit: PAGE_SIZE,
    total: TOTAL_ITEMS,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };

  const handleField = (event) => {
    setFields((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const confirmDialog = () => {
    const kind = dialog;
    setDialogLoading(true);

    setTimeout(() => {
      setDialogLoading(false);
      setDialog(null);
      toast.success(
        kind === "danger"
          ? "The dangerous action was confirmed."
          : "The action was confirmed.",
      );
    }, 1000);
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="Component preview"
        subtitle="Development only. Every shared UI piece in one place, for checking the design."
        backTo="/"
        backLabel="Back to ProofLoop"
        meta={
          <>
            <Badge tone="brand">Design system</Badge>
            <Badge tone="amber">Not in production builds</Badge>
          </>
        }
        actions={
          <Button
            variant="secondary"
            onClick={() => toast.success("Header actions work too.")}
          >
            Action
          </Button>
        }
      />

      <Section
        title="Buttons"
        description="Variants, sizes, loading and disabled states."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button size="sm">Small</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section
        title="Badges"
        description="Job statuses use these tones through getStatusInfo()."
      >
        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(JOB_STATUSES).map(([value, status]) => (
            <Badge key={value} tone={status.tone} dot>
              {status.label}
            </Badge>
          ))}
          <Badge tone="brand">Web development</Badge>
          <Badge>react</Badge>
          <Badge tone="amber">{getDeadlineInfo(SAMPLE_TOMORROW).label}</Badge>
        </div>
      </Section>

      <Section
        title="Form fields"
        description="Input, password, textarea with counter, select, disabled, and an error."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Title"
            name="title"
            value={fields.title}
            onChange={handleField}
            hint="A short, specific headline."
            required
          />
          <FormField
            label="Password"
            name="password"
            type="password"
            value="secret123"
            onChange={() => {}}
            required
          />
          <FormField
            label="Description"
            name="description"
            as="textarea"
            rows={4}
            value={fields.description}
            onChange={handleField}
            counter={{ current: fields.description.length, max: 5000 }}
            required
          />
          <div className="space-y-5">
            <FormField
              label="Category"
              name="category"
              as="select"
              value={fields.category}
              onChange={handleField}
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
              label="Currency"
              name="currency"
              as="select"
              value={fields.currency}
              onChange={handleField}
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
            label="Locked field"
            name="locked"
            value="Cannot be changed"
            onChange={() => {}}
            disabled
            hint="Fields the backend locks are disabled with a reason like this."
            required
          />
          <FormField
            label="Field with an error"
            name="broken"
            value="x"
            onChange={() => {}}
            error="Title must be at least 5 characters"
            required
          />
        </div>
      </Section>

      <Section
        title="Alerts and notifications"
        description="Alerts are inline. Toasts appear bottom-right and disappear on their own."
      >
        <div className="space-y-3">
          <Alert variant="info">Information message.</Alert>
          <Alert variant="success">Success message.</Alert>
          <Alert variant="warning">Warning message.</Alert>
          <Alert variant="error">Error message.</Alert>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={() => toast.success("Job published.")}
          >
            Show success toast
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              toast.error("Could not save the job. Please try again.")
            }
          >
            Show error toast
          </Button>
        </div>
      </Section>

      <Section
        title="Confirmation dialogs"
        description="Escape and a click outside both cancel. Buttons lock while the action runs (simulated, 1 second)."
      >
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setDialog("primary")}>
            Open normal dialog
          </Button>
          <Button variant="secondary" onClick={() => setDialog("danger")}>
            Open danger dialog
          </Button>
        </div>

        <ConfirmDialog
          open={dialog !== null}
          variant={dialog === "danger" ? "danger" : "primary"}
          title={dialog === "danger" ? "Close this job?" : "Publish this job?"}
          confirmLabel={dialog === "danger" ? "Close job" : "Publish"}
          loading={dialogLoading}
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        >
          {dialog === "danger"
            ? "The job will be cancelled and cannot be reopened."
            : "Workers will be able to see this job. Its title, category and budget can no longer be changed."}
        </ConfirmDialog>
      </Section>

      <Section
        title="Pagination"
        description="Driven by the same pagination object the API returns."
      >
        <Pagination pagination={pagination} onPageChange={setPage} />
      </Section>

      <Section title="Empty and loading states">
        <div className="space-y-6">
          <EmptyState
            title="No jobs yet"
            description="Jobs you create will show up here."
            action={<Button>Post a job</Button>}
          />
          <LoadingBlock label="Loading jobs..." className="py-6" />
        </div>
      </Section>

      <Section
        title="useFetch"
        description="Loads from the real API. Stop the backend and press Retry to see the error state."
      >
        {health.loading && (
          <LoadingBlock label="Checking the API..." className="py-4" />
        )}

        {!health.loading && health.error && (
          <Alert variant="error">
            {health.error.message}
            <div className="mt-3">
              <Button size="sm" variant="secondary" onClick={health.reload}>
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {!health.loading && health.data && (
          <Alert variant="success">
            API status: <strong>{health.data.status}</strong> (
            {health.data.service})
            <div className="mt-3">
              <Button size="sm" variant="secondary" onClick={health.reload}>
                Reload
              </Button>
            </div>
          </Alert>
        )}
      </Section>

      <Section
        title="Formatting helpers"
        description="Used by job cards and pages."
      >
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-slate-500">formatBudget</dt>
            <dd className="mt-0.5 text-slate-900">
              {formatBudget({ amount: 500, currency: "USD" })} ·{" "}
              {formatBudget({ amount: 1250.5, currency: "EUR" })} ·{" "}
              {formatBudget({ amount: 75000, currency: "INR" })}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">
              formatDeadline (UTC date)
            </dt>
            <dd className="mt-0.5 text-slate-900">
              {formatDeadline(SAMPLE_TOMORROW)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">formatDate (local)</dt>
            <dd className="mt-0.5 text-slate-900">{formatDate(SAMPLE_NOW)}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">
              getDeadlineInfo(tomorrow)
            </dt>
            <dd className="mt-0.5 text-slate-900">
              {getDeadlineInfo(SAMPLE_TOMORROW).label}
            </dd>
          </div>
        </dl>
      </Section>
    </main>
  );
}

export default ComponentsPage;

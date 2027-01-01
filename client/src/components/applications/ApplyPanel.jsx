import { useState } from "react";
import { applyToJob, withdrawApplication } from "../../services/applications";
import {
  acceptInvitation,
  declineInvitation,
} from "../../services/invitations";
import { useToast } from "../../hooks/useToast";
import Alert from "../ui/Alert";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import AcceptInvitationDialog from "../invitations/AcceptInvitationDialog";
import ApplicationFields from "./ApplicationFields";
import { formatBudget, formatDate } from "../../utils/jobOptions";
import { getApplicationDisplay } from "../../utils/applicationOptions";
import {
  EMPTY_APPLICATION_FORM,
  buildApplicationPayload,
  splitApplicationApiError,
  validateApplicationForm,
} from "../../utils/applicationValidators";

const sectionClass =
  "mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm";
const headingClass =
  "text-sm font-semibold uppercase tracking-wide text-slate-500";

// Props: job, application (the worker's own, or null), invitation (a pending one, or null),
// onChanged() to reload them after any change.
function ApplyPanel({ job, application, invitation, onChanged }) {
  const toast = useToast();
  const [values, setValues] = useState(EMPTY_APPLICATION_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [dialog, setDialog] = useState(null); // null, "withdraw", "accept" or "decline"
  const [acting, setActing] = useState(false);

  const currency = job.budget.currency;
  const isActive =
    application &&
    (application.status === "pending" || application.status === "selected");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleApply = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError("");

    const errors = validateApplicationForm(values);
    setFieldErrors(errors);

    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      form.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await applyToJob(job.id, buildApplicationPayload(values));
      toast.success("Application sent.");
      setValues(EMPTY_APPLICATION_FORM);
      onChanged();
    } catch (err) {
      const { fieldErrors: serverFieldErrors, formError: serverFormError } =
        splitApplicationApiError(err);
      setFieldErrors(serverFieldErrors);
      setFormError(serverFormError);

      // 409 / 404: what is on screen is out of date (already applied, or the job changed).
      if (err.status === 409 || err.status === 404) onChanged();
    } finally {
      setSubmitting(false);
    }
  };

  // Withdraw / decline: ask, run, tell the user, then reload so the screen matches reality.
  const runAction = async (request, successMessage) => {
    setActing(true);
    try {
      await request();
      toast.success(successMessage);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActing(false);
      setDialog(null);
      onChanged();
    }
  };

  const handleAccept = async (payload) => {
    try {
      await acceptInvitation(invitation.id, payload);
    } catch (err) {
      if (err.status === 409 || err.status === 404) onChanged();
      throw err; // the dialog shows the message
    }

    toast.success("Invitation accepted. Your application was sent.");
    setDialog(null);
    onChanged();
  };

  const renderApplication = () => {
    const display = getApplicationDisplay(application);

    return (
      <section className={sectionClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={headingClass}>Your application</h2>
          <Badge tone={display.tone} dot>
            {display.label}
          </Badge>
        </div>

        <p className="mt-4 whitespace-pre-line break-words text-sm text-slate-700">
          {application.message}
        </p>
        <p className="mt-3 text-xs text-slate-500">
          Submitted {formatDate(application.createdAt)}
          {application.proposedAmount != null &&
            ` · Your offer: ${formatBudget({ amount: application.proposedAmount, currency })}`}
        </p>
        {display.note && (
          <p className="mt-2 text-sm text-slate-600">{display.note}</p>
        )}

        {application.status === "pending" && (
          <div className="mt-4">
            <Button variant="secondary" onClick={() => setDialog("withdraw")}>
              Withdraw application
            </Button>
          </div>
        )}
      </section>
    );
  };

  const renderForm = () => {
    const isReapply = application?.status === "withdrawn";

    return (
      <section className={sectionClass}>
        <h2 className={headingClass}>
          {isReapply ? "Apply again" : "Apply for this job"}
        </h2>
        {isReapply && (
          <p className="mt-2 text-sm text-slate-500">
            You withdrew your earlier application. You can apply again.
          </p>
        )}

        {invitation && (
          <Alert variant="info" className="mt-4">
            <p className="font-medium">
              {invitation.job?.customer?.name ?? "The customer"} invited you to
              apply for this job.
            </p>
            {invitation.message && (
              <p className="mt-2 whitespace-pre-line break-words italic">
                {invitation.message}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setDialog("accept")}>
                Accept invitation
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setDialog("decline")}
              >
                Decline
              </Button>
            </div>
          </Alert>
        )}

        <form onSubmit={handleApply} noValidate className="mt-5 space-y-5">
          {formError && <Alert variant="error">{formError}</Alert>}

          <ApplicationFields
            values={values}
            errors={fieldErrors}
            onChange={handleChange}
            currency={currency}
            messageHint="Tell the customer why you are a good fit and how you would approach the job."
          />

          <Button type="submit" loading={submitting}>
            {isReapply ? "Apply again" : "Submit application"}
          </Button>
        </form>
      </section>
    );
  };

  return (
    <>
      {isActive ? renderApplication() : renderForm()}

      <ConfirmDialog
        open={dialog === "withdraw"}
        variant="danger"
        title="Withdraw your application?"
        confirmLabel="Withdraw"
        loading={acting}
        onConfirm={() =>
          runAction(
            () => withdrawApplication(application.id),
            "Application withdrawn.",
          )
        }
        onCancel={() => setDialog(null)}
      >
        The customer will no longer see it as an active application. You can
        apply again while the job is open.
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "decline"}
        variant="danger"
        title="Decline this invitation?"
        confirmLabel="Decline invitation"
        loading={acting}
        onConfirm={() =>
          runAction(
            () => declineInvitation(invitation.id),
            "Invitation declined.",
          )
        }
        onCancel={() => setDialog(null)}
      >
        The customer will see that you declined. You can still apply to the job
        yourself.
      </ConfirmDialog>

      {dialog === "accept" && invitation && (
        <AcceptInvitationDialog
          invitation={invitation}
          onAccept={handleAccept}
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  );
}

export default ApplyPanel;

import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { formatBudget, formatDate, getInitials } from "../../utils/jobOptions";
import { APPLICATION_STATUSES } from "../../utils/applicationOptions";

// One applicant, as the job's owner sees them: public profile facts only.
function ApplicantCard({ application, job, canSelect, onSelect }) {
  const { worker } = application;
  const status = APPLICATION_STATUSES[application.status] ?? {
    label: application.status,
    tone: "slate",
  };
  const years = worker.experienceYears;
  const details = [
    worker.profession,
    worker.city,
    years != null
      ? `${years} ${years === 1 ? "year" : "years"} experience`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article
      className={`rounded-lg border p-4 ${
        application.status === "selected"
          ? "border-green-300 bg-green-50/40"
          : "border-slate-200 bg-white"
      } ${application.status === "withdrawn" ? "opacity-70" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
            {getInitials(worker.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{worker.name}</p>
            <p className="truncate text-xs text-slate-500">{details}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {application.source === "invitation" && (
            <Badge tone="brand">Invited</Badge>
          )}
          <Badge tone={status.tone} dot>
            {status.label}
          </Badge>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-line break-words text-sm text-slate-700">
        {application.message}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Applied {formatDate(application.createdAt)}
          {application.proposedAmount != null &&
            ` · Offer: ${formatBudget({ amount: application.proposedAmount, currency: job.budget.currency })} (budget ${formatBudget(job.budget)})`}
        </p>

        {canSelect && application.status === "pending" && (
          <Button size="sm" onClick={() => onSelect(application)}>
            Select
          </Button>
        )}
      </div>
    </article>
  );
}

export default ApplicantCard;

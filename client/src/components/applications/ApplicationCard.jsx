import { Link } from "react-router-dom";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import {
  formatBudget,
  formatDate,
  getCategoryLabel,
} from "../../utils/jobOptions";
import {
  getApplicationDisplay,
  isJobViewable,
} from "../../utils/applicationOptions";

function ApplicationCard({ application, onWithdraw }) {
  const { job } = application;
  const display = getApplicationDisplay(application);
  const viewable = isJobViewable(job);
  const jobPath = job ? `/worker/jobs/${job.id}` : "";

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold text-slate-900">
            {viewable ? (
              <Link
                to={jobPath}
                className="hover:text-brand-700 focus:outline-none focus-visible:underline"
              >
                {job.title}
              </Link>
            ) : (
              (job?.title ?? "Job unavailable")
            )}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {job && (
              <Badge tone="brand">{getCategoryLabel(job.category)}</Badge>
            )}
            {job?.customer && <span>Posted by {job.customer.name}</span>}
          </div>
        </div>

        <Badge tone={display.tone} dot>
          {display.label}
        </Badge>
      </div>

      <p className="mt-3 line-clamp-2 break-words text-sm text-slate-600">
        {application.message}
      </p>
      {display.note && (
        <p className="mt-2 text-sm text-slate-600">{display.note}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Applied {formatDate(application.createdAt)}
          {application.proposedAmount != null &&
            job?.budget &&
            ` · Your offer: ${formatBudget({ amount: application.proposedAmount, currency: job.budget.currency })}`}
          {job?.budget && ` · Budget: ${formatBudget(job.budget)}`}
        </p>

        <div className="flex gap-2">
          {viewable && (
            <Button as={Link} to={jobPath} size="sm" variant="secondary">
              View job
            </Button>
          )}
          {application.status === "pending" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onWithdraw(application)}
            >
              Withdraw
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export default ApplicationCard;

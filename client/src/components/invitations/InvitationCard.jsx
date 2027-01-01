import { Link } from "react-router-dom";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import {
  formatBudget,
  formatDate,
  formatDeadline,
  getCategoryLabel,
} from "../../utils/jobOptions";
import {
  getInvitationDisplay,
  isJobViewable,
} from "../../utils/applicationOptions";

function InvitationCard({ invitation, onAccept, onDecline }) {
  const { job } = invitation;
  const display = getInvitationDisplay(invitation);
  const viewable = isJobViewable(job);
  const jobPath = job ? `/worker/jobs/${job.id}` : "";
  const pending = invitation.status === "pending";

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
            {job?.customer && <span>Invited by {job.customer.name}</span>}
          </div>
        </div>

        <Badge tone={display.tone} dot>
          {display.label}
        </Badge>
      </div>

      {invitation.message && (
        <p className="mt-3 whitespace-pre-line break-words border-l-2 border-brand-200 pl-3 text-sm italic text-slate-600">
          {invitation.message}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Invited {formatDate(invitation.createdAt)}
          {job?.budget && ` · ${formatBudget(job.budget)}`}
          {job?.deadline && ` · Due ${formatDeadline(job.deadline)}`}
        </p>

        {pending && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onDecline(invitation)}
            >
              Decline
            </Button>
            <Button
              size="sm"
              disabled={!display.canAccept}
              onClick={() => onAccept(invitation)}
            >
              Accept
            </Button>
          </div>
        )}
      </div>

      {display.reason && (
        <p className="mt-2 text-xs text-amber-700">{display.reason}</p>
      )}
    </article>
  );
}

export default InvitationCard;

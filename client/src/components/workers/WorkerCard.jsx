import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { getInitials } from "../../utils/jobOptions";

const APPLICATION_BADGES = {
  pending: { label: "Applied", tone: "green" },
  selected: { label: "Selected", tone: "green" },
  withdrawn: { label: "Withdrew", tone: "slate" },
};

const INVITATION_BADGES = {
  pending: { label: "Invited", tone: "amber" },
  accepted: { label: "Accepted invitation", tone: "green" },
  declined: { label: "Declined invitation", tone: "slate" },
  cancelled: { label: "Invitation cancelled", tone: "slate" },
};

// A worker in the directory, with their relationship to THIS job (from the API).
function WorkerCard({ worker, canInvite, onInvite }) {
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

  const applicationBadge = APPLICATION_BADGES[worker.application];
  const invitationBadge = INVITATION_BADGES[worker.invitation];

  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
          {getInitials(worker.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{worker.name}</p>
          <p className="truncate text-xs text-slate-500">{details}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {applicationBadge && (
          <Badge tone={applicationBadge.tone} dot>
            {applicationBadge.label}
          </Badge>
        )}
        {invitationBadge && (
          <Badge tone={invitationBadge.tone} dot>
            {invitationBadge.label}
          </Badge>
        )}
        <Button
          size="sm"
          disabled={!canInvite}
          onClick={() => onInvite(worker)}
        >
          Invite
        </Button>
      </div>
    </article>
  );
}

export default WorkerCard;

import { Link } from "react-router-dom";
import Badge from "../ui/Badge";
import JobStatusBadge from "./JobStatusBadge";
import {
  formatBudget,
  formatDate,
  formatDeadline,
  getCategoryLabel,
  getDeadlineInfo,
  getInitials,
} from "../../utils/jobOptions";

const MAX_SKILLS_SHOWN = 4;

const DEADLINE_TEXT = {
  red: "text-red-600",
  amber: "text-amber-700",
  slate: "text-slate-500",
};

function JobCard({ job, to, variant = "owner" }) {
  const deadlineInfo = getDeadlineInfo(job.deadline);
  const isActive = job.status === "draft" || job.status === "open";
  const shownSkills = job.skills.slice(0, MAX_SKILLS_SHOWN);
  const hiddenSkills = job.skills.length - shownSkills.length;

  return (
    <article className="relative flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-200 hover:shadow-md focus-within:ring-2 focus-within:ring-brand-600">
      <div className="flex items-center justify-between gap-2">
        <Badge tone="brand">{getCategoryLabel(job.category)}</Badge>
        {variant === "owner" ? (
          <JobStatusBadge status={job.status} />
        ) : (
          <span className="text-xs text-slate-500">
            {formatDate(job.publishedAt)}
          </span>
        )}
      </div>

      <h3 className="mt-3 break-words text-lg font-semibold leading-snug text-slate-900">
        <Link
          to={to}
          className="after:absolute after:inset-0 focus:outline-none"
        >
          {job.title}
        </Link>
      </h3>

      <p className="mt-2 line-clamp-3 break-words text-sm text-slate-600">
        {job.description}
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {shownSkills.map((skill) => (
          <Badge key={skill}>{skill}</Badge>
        ))}
        {hiddenSkills > 0 && <Badge tone="brand">+{hiddenSkills}</Badge>}
      </div>

      <div className="mt-auto pt-5">
        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-lg font-semibold text-slate-900">
              {formatBudget(job.budget)}
            </p>
            <p className="text-right text-xs text-slate-500">
              Due {formatDeadline(job.deadline)}
              {isActive && deadlineInfo.label && (
                <span
                  className={`block font-medium ${DEADLINE_TEXT[deadlineInfo.tone]}`}
                >
                  {deadlineInfo.label}
                </span>
              )}
            </p>
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
            {variant === "public" ? (
              <>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-700">
                  {getInitials(job.customer?.name)}
                </span>
                <span className="truncate">{job.customer?.name}</span>
              </>
            ) : (
              <span>
                Updated {formatDate(job.updatedAt)}
                {(job.status === "open" || job.status === "assigned") &&
                  ` · ${job.applicationCount ?? 0} applicant${job.applicationCount === 1 ? "" : "s"}`}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default JobCard;

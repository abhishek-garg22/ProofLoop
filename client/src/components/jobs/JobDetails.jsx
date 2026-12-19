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

function Card({ title, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SummaryRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-slate-900">
        {children}
      </dd>
    </div>
  );
}

// variant "owner": the customer's own view (shows status). variant "public": a worker's view
// (shows who posted the job).
function JobDetails({ job, variant = "owner", children }) {
  const deadlineInfo = getDeadlineInfo(job.deadline);
  const showDeadlineInfo =
    (job.status === "draft" || job.status === "open") && deadlineInfo.label;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card title="Description">
          <p className="whitespace-pre-line break-words text-slate-700">
            {job.description}
          </p>
        </Card>

        <Card title="Required skills">
          <div className="flex flex-wrap gap-2">
            {job.skills.map((skill) => (
              <Badge key={skill} tone="brand">
                {skill}
              </Badge>
            ))}
          </div>
        </Card>

        {children}
      </div>

      <aside className="order-first lg:order-none">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-6">
          <p className="text-sm font-medium text-slate-500">Budget</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            {formatBudget(job.budget)}
          </p>

          <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            <SummaryRow label="Deadline">
              <div className="flex flex-col items-end gap-1">
                <span>{formatDeadline(job.deadline)}</span>
                {showDeadlineInfo && (
                  <Badge tone={deadlineInfo.tone}>{deadlineInfo.label}</Badge>
                )}
              </div>
            </SummaryRow>

            <SummaryRow label="Category">
              {getCategoryLabel(job.category)}
            </SummaryRow>

            {variant === "owner" && (
              <SummaryRow label="Status">
                <JobStatusBadge status={job.status} />
              </SummaryRow>
            )}

            <SummaryRow label="Published">
              {job.publishedAt
                ? formatDate(job.publishedAt)
                : "Not published yet"}
            </SummaryRow>

            {variant === "public" && (
              <SummaryRow label="Posted by">
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-700">
                    {getInitials(job.customer?.name)}
                  </span>
                  {job.customer?.name}
                </span>
              </SummaryRow>
            )}

            <SummaryRow label="Last updated">
              {formatDate(job.updatedAt)}
            </SummaryRow>
          </dl>
        </section>
      </aside>
    </div>
  );
}

export default JobDetails;

import { Link } from "react-router-dom";
import { getCustomerDashboard } from "../../services/dashboard";
import { useFetch } from "../../hooks/useFetch";
import {
  JOB_STATUS_ORDER,
  formatBudget,
  getStatusInfo,
} from "../../utils/jobOptions";
import Alert from "../ui/Alert";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import LoadingBlock from "../ui/LoadingBlock";
import DashboardSection from "./DashboardSection";
import StatCard from "./StatCard";

const ROW_LINK =
  "flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";

function CustomerOverview() {
  const { data, error, reload } = useFetch(
    getCustomerDashboard,
    "customer-dashboard",
  );

  if (error) {
    return (
      <Alert variant="error" className="mb-6">
        {error.message}
        <div className="mt-3">
          <Button size="sm" variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      </Alert>
    );
  }

  if (!data) {
    return <LoadingBlock label="Loading your overview..." className="py-10" />;
  }

  const {
    counts,
    pendingApplicants,
    pendingInvitations,
    needsAttention,
    projects,
  } = data;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total jobs" value={counts.total} to="/customer/jobs" />
        <StatCard
          label="Open jobs"
          value={counts.open}
          to="/customer/jobs?status=open"
        />
        <StatCard
          label="Applicants to review"
          value={pendingApplicants}
          hint="On your open jobs"
        />
        <StatCard
          label="Pending invitations"
          value={pendingInvitations}
          hint="Sent, not answered yet"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardSection title="Needs attention">
          {needsAttention.length === 0 ? (
            <p className="text-sm text-slate-500">
              No applicants are waiting. Open jobs with applicants will appear
              here.
            </p>
          ) : (
            <ul className="-mx-2 divide-y divide-slate-100">
              {needsAttention.map((job) => (
                <li key={job.id}>
                  <Link to={`/customer/jobs/${job.id}`} className={ROW_LINK}>
                    <span className="min-w-0 truncate text-sm font-medium text-slate-900">
                      {job.title}
                    </span>
                    <Badge tone="brand">
                      {job.applicationCount}{" "}
                      {job.applicationCount === 1 ? "applicant" : "applicants"}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DashboardSection>

        <DashboardSection
          title="Active projects"
          actionTo="/customer/jobs?status=assigned"
          actionLabel="View assigned"
        >
          {projects.length === 0 ? (
            <p className="text-sm text-slate-500">
              Once you select a worker, the project shows up here with who is
              doing it.
            </p>
          ) : (
            <ul className="-mx-2 divide-y divide-slate-100">
              {projects.map((project) => {
                const status = getStatusInfo(project.status);

                return (
                  <li key={project.id}>
                    <Link
                      to={`/customer/jobs/${project.id}`}
                      className={ROW_LINK}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-900">
                          {project.title}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {project.worker?.name ?? "No worker"} ·{" "}
                          {formatBudget(project.budget)}
                        </span>
                      </span>
                      <Badge tone={status.tone} dot>
                        {status.label}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </DashboardSection>
      </div>

      <DashboardSection title="Jobs by status">
        <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {JOB_STATUS_ORDER.map((value) => {
            const status = getStatusInfo(value);

            return (
              <li key={value}>
                <Link
                  to={`/customer/jobs?status=${value}`}
                  className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 transition hover:border-brand-200 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <Badge tone={status.tone} dot className="self-start">
                    {status.label}
                  </Badge>
                  <span className="text-2xl font-bold text-slate-900">
                    {counts[value]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </DashboardSection>

      <div className="flex flex-wrap gap-3">
        <Button as={Link} to="/customer/jobs/new">
          Post a job
        </Button>
        <Button as={Link} to="/customer/jobs" variant="secondary">
          View my jobs
        </Button>
      </div>
    </div>
  );
}

export default CustomerOverview;

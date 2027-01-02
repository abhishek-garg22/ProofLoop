import { Link } from "react-router-dom";
import { getWorkerDashboard } from "../../services/dashboard";
import { useFetch } from "../../hooks/useFetch";
import {
  formatBudget,
  formatDeadline,
  getStatusInfo,
} from "../../utils/jobOptions";
import Alert from "../ui/Alert";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import LoadingBlock from "../ui/LoadingBlock";
import DashboardSection from "./DashboardSection";
import StatCard from "./StatCard";

function WorkerOverview() {
  const { data, error, reload } = useFetch(
    getWorkerDashboard,
    "worker-dashboard",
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

  const { applications, pendingInvitations, projects, activeProjects } = data;
  const activeCount = projects.assigned + projects.in_progress;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pending applications"
          value={applications.pending}
          hint="Waiting for a decision"
          to="/worker/applications?status=pending"
        />
        <StatCard
          label="Selected"
          value={applications.selected}
          hint="Customers chose you"
          to="/worker/applications?status=selected"
        />
        <StatCard
          label="Invitations to answer"
          value={pendingInvitations}
          hint="On jobs that are still open"
          to="/worker/invitations"
        />
        <StatCard
          label="Active projects"
          value={activeCount}
          hint={`${projects.completed} completed`}
          to="/worker/projects"
        />
      </div>

      <DashboardSection
        title="My projects"
        actionTo="/worker/projects"
        actionLabel="View all"
      >
        {activeProjects.length === 0 ? (
          <p className="text-sm text-slate-500">
            When a customer selects you for a job, the project appears here.
          </p>
        ) : (
          <ul className="-mx-2 divide-y divide-slate-100">
            {activeProjects.map((project) => {
              const status = getStatusInfo(project.status);

              return (
                <li key={project.id}>
                  <Link
                    to={`/worker/jobs/${project.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {project.title}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {project.customer?.name} ·{" "}
                        {formatBudget(project.budget)} · Due{" "}
                        {formatDeadline(project.deadline)}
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

      <div className="flex flex-wrap gap-3">
        <Button as={Link} to="/worker/jobs">
          Find jobs
        </Button>
        <Button as={Link} to="/worker/applications" variant="secondary">
          My applications
        </Button>
        <Button as={Link} to="/worker/invitations" variant="secondary">
          Invitations
        </Button>
      </div>
    </div>
  );
}

export default WorkerOverview;

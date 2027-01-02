import { Link, useSearchParams } from "react-router-dom";
import { listMyProjects } from "../../services/dashboard";
import { useFetch } from "../../hooks/useFetch";
import {
  formatBudget,
  formatDeadline,
  getCategoryLabel,
  getDeadlineInfo,
  getStatusInfo,
} from "../../utils/jobOptions";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";

const TABS = [
  { value: "", label: "All" },
  { value: "assigned", label: "Assigned" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
];

function ProjectCard({ project }) {
  const status = getStatusInfo(project.status);
  const deadline = getDeadlineInfo(project.deadline);

  return (
    <li>
      <Link
        to={`/worker/jobs/${project.id}`}
        className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-base font-semibold text-slate-900">
            {project.title}
          </h2>
          <Badge tone={status.tone} dot>
            {status.label}
          </Badge>
        </div>

        <p className="mt-1 text-sm text-slate-500">
          For {project.customer?.name ?? "a customer"} ·{" "}
          {getCategoryLabel(project.category)}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span className="font-medium text-slate-900">
            {formatBudget(project.budget)}
          </span>
          <span>Due {formatDeadline(project.deadline)}</span>
          {project.status !== "completed" && deadline.label && (
            <Badge tone={deadline.tone}>{deadline.label}</Badge>
          )}
        </div>
      </Link>
    </li>
  );
}

function MyProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get("status") ?? "";
  const status = TABS.some((tab) => tab.value === rawStatus) ? rawStatus : "";
  const page = Math.max(
    1,
    Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
  );

  const { data, error, loading, reload } = useFetch(
    () => listMyProjects({ status, page }),
    `${status}:${page}`,
  );

  const update = (next) => {
    const params = new URLSearchParams();
    if (next.status) params.set("status", next.status);
    if (next.page > 1) params.set("page", String(next.page));
    setSearchParams(params);
  };

  return (
    <div>
      <PageHeader
        title="My projects"
        subtitle="Jobs where a customer selected you. Open one to see its details."
      />

      <nav
        aria-label="Filter projects"
        className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200"
      >
        {TABS.map((tab) => {
          const active = tab.value === status;

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => update({ status: tab.value, page: 1 })}
              aria-current={active ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                active
                  ? "border-brand-600 text-brand-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {error && (
        <Alert variant="error">
          {error.message}
          <div className="mt-3">
            <Button size="sm" variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {!error && !data && <LoadingBlock label="Loading projects..." />}

      {!error && data && (
        <>
          {data.projects.length === 0 ? (
            <EmptyState
              title={
                status ? "No projects with this status" : "No projects yet"
              }
              description="When a customer selects you for a job, it shows up here."
              action={
                <Button as={Link} to="/worker/jobs">
                  Find jobs
                </Button>
              }
            />
          ) : (
            <ul
              className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`}
            >
              {data.projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </ul>
          )}

          <Pagination
            pagination={data.pagination}
            disabled={loading}
            onPageChange={(nextPage) => update({ status, page: nextPage })}
          />
        </>
      )}
    </div>
  );
}

export default MyProjectsPage;

import { Link, useSearchParams } from "react-router-dom";
import { listMyJobs } from "../../services/jobs";
import { useFetch } from "../../hooks/useFetch";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import JobCard from "../../components/jobs/JobCard";
import { JOB_STATUS_ORDER, getStatusInfo } from "../../utils/jobOptions";

const PAGE_SIZE = 9;

const TABS = [
  { value: "", label: "All" },
  ...JOB_STATUS_ORDER.map((value) => ({
    value,
    label: getStatusInfo(value).label,
  })),
];

// "?status=open&page=2" (or "" for the first page of everything)
const buildSearch = (status, page) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  return query ? `?${query}` : "";
};

function EmptyJobs({ status, total }) {
  if (total > 0) {
    // The page number is beyond the last page (for example an old bookmark).
    return (
      <EmptyState
        title="That page is empty"
        description="There are no jobs on this page."
        action={
          <Button
            as={Link}
            to={{ search: buildSearch(status, 1) }}
            variant="secondary"
          >
            Go to the first page
          </Button>
        }
      />
    );
  }

  if (status) {
    return (
      <EmptyState
        title={`No ${getStatusInfo(status).label.toLowerCase()} jobs`}
        description="Jobs with this status will appear here."
        action={
          <Button as={Link} to={{ search: "" }} variant="secondary">
            Show all jobs
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      title="You haven't posted any jobs yet"
      description="Describe what you need, set a budget and a deadline, and save it as a draft. You can publish it when you're ready."
      action={
        <Button as={Link} to="/customer/jobs/new">
          Post your first job
        </Button>
      }
    />
  );
}

function MyJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // The tab and the page live in the URL, so reload and the Back button work.
  const statusParam = searchParams.get("status");
  const status = JOB_STATUS_ORDER.includes(statusParam) ? statusParam : "";
  const pageNumber = Number(searchParams.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  const { data, error, loading, reload } = useFetch(
    () => listMyJobs({ status, page, limit: PAGE_SIZE }),
    `${status}:${page}`,
  );

  const goToPage = (nextPage) => {
    setSearchParams(new URLSearchParams(buildSearch(status, nextPage)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const jobs = data?.jobs ?? [];
  const pagination = data?.pagination;

  return (
    <div>
      <PageHeader
        title="My jobs"
        subtitle="Create, review and manage the jobs you've posted."
        actions={
          <Button as={Link} to="/customer/jobs/new">
            Post a job
          </Button>
        }
      />

      <nav
        aria-label="Filter jobs by status"
        className="-mb-px mb-6 flex gap-1 overflow-x-auto border-b border-slate-200"
      >
        {TABS.map((tab) => {
          const active = tab.value === status;

          return (
            <Link
              key={tab.value || "all"}
              to={{ search: buildSearch(tab.value, 1) }}
              aria-current={active ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                active
                  ? "border-brand-600 text-brand-700"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {error && (
        <Alert variant="error">
          <p>{error.message}</p>
          <div className="mt-3">
            <Button size="sm" variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {!error && !data && <LoadingBlock label="Loading your jobs..." />}

      {!error && data && jobs.length === 0 && (
        <EmptyJobs status={status} total={pagination.total} />
      )}

      {!error && data && jobs.length > 0 && (
        <div
          aria-busy={loading}
          className={loading ? "opacity-60 transition-opacity" : ""}
        >
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <li key={job.id}>
                <JobCard job={job} to={`/customer/jobs/${job.id}`} />
              </li>
            ))}
          </ul>

          <Pagination
            pagination={pagination}
            onPageChange={goToPage}
            disabled={loading}
          />
        </div>
      )}
    </div>
  );
}

export default MyJobsPage;

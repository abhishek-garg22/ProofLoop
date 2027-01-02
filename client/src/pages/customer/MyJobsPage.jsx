import { Link, useSearchParams } from "react-router-dom";
import { searchMyJobs } from "../../services/jobSearch";
import { useFetch } from "../../hooks/useFetch";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import JobCard from "../../components/jobs/JobCard";
import JobFilters from "../../components/jobs/JobFilters";
import {
  filtersToParams,
  hasActiveFilters,
  readFilters,
} from "../../utils/jobFilters";
import { JOB_STATUS_ORDER, getStatusInfo } from "../../utils/jobOptions";

const PAGE_SIZE = 9;

const TABS = [
  { value: "", label: "All" },
  ...JOB_STATUS_ORDER.map((value) => ({
    value,
    label: getStatusInfo(value).label,
  })),
];

function EmptyJobs({
  status,
  total,
  filtersActive,
  firstPageSearch,
  clearSearch,
}) {
  if (total > 0) {
    // The page number is beyond the last page (for example an old bookmark).
    return (
      <EmptyState
        title="That page is empty"
        description="There are no jobs on this page."
        action={
          <Button
            as={Link}
            to={{ search: firstPageSearch }}
            variant="secondary"
          >
            Go to the first page
          </Button>
        }
      />
    );
  }

  if (filtersActive) {
    return (
      <EmptyState
        title="No jobs match your search"
        description="Try different words, or clear the search and filters."
        action={
          <Button as={Link} to={{ search: clearSearch }} variant="secondary">
            Clear search and filters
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

  // The tab, search, filters, sorting and page all live in the URL.
  const statusParam = searchParams.get("status");
  const status = JOB_STATUS_ORDER.includes(statusParam) ? statusParam : "";
  const filters = readFilters(searchParams, "mine");
  const filtersActive = hasActiveFilters(filters, "mine");
  const filterKey = filtersToParams(filters, "mine").toString();

  const pageNumber = Number(searchParams.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  const { data, error, loading, reload } = useFetch(
    () => searchMyJobs({ ...filters, status, page, limit: PAGE_SIZE }),
    `${status}|${filterKey}|${page}`,
  );

  // "?status=open&q=logo&page=2", keeping the search and filters unless told otherwise.
  const buildSearch = ({
    status: nextStatus,
    page: nextPage = 1,
    withFilters = true,
  }) => {
    const params = withFilters
      ? filtersToParams(filters, "mine")
      : new URLSearchParams();
    if (nextStatus) params.set("status", nextStatus);
    if (nextPage > 1) params.set("page", String(nextPage));

    const query = params.toString();
    return query ? `?${query}` : "";
  };

  const applyFilters = (next) => {
    const params = filtersToParams(next, "mine");
    if (status) params.set("status", status);
    setSearchParams(params);
  };

  const clearFilters = () => setSearchParams(status ? { status } : {});

  const goToPage = (nextPage) => {
    setSearchParams(
      new URLSearchParams(buildSearch({ status, page: nextPage })),
    );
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

      <JobFilters
        key={filterKey}
        variant="mine"
        applied={filters}
        active={filtersActive}
        onApply={applyFilters}
        onClear={clearFilters}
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
              to={{ search: buildSearch({ status: tab.value }) }}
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
        <EmptyJobs
          status={status}
          total={pagination.total}
          filtersActive={filtersActive}
          firstPageSearch={buildSearch({ status })}
          clearSearch={buildSearch({ status, withFilters: false })}
        />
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

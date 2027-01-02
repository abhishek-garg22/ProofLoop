import { Link, useSearchParams } from "react-router-dom";
import { searchOpenJobs } from "../../services/jobSearch";
import { useFetch } from "../../hooks/useFetch";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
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

const PAGE_SIZE = 9;

function BrowseJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters, sorting and the page number all live in the URL, so reload and Back work.
  const filters = readFilters(searchParams, "browse");
  const filtersActive = hasActiveFilters(filters, "browse");
  const filterKey = filtersToParams(filters, "browse").toString();

  const pageNumber = Number(searchParams.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  const { data, error, loading, reload } = useFetch(
    () => searchOpenJobs({ ...filters, page, limit: PAGE_SIZE }),
    `${filterKey}|${page}`,
  );

  // A new search or filter always starts on page 1.
  const applyFilters = (next) =>
    setSearchParams(filtersToParams(next, "browse"));
  const clearFilters = () => setSearchParams({});

  const goToPage = (nextPage) => {
    const params = filtersToParams(filters, "browse");
    if (nextPage > 1) params.set("page", String(nextPage));

    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const jobs = data?.jobs ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total;

  return (
    <div>
      <PageHeader
        title="Find jobs"
        subtitle="Search open jobs posted by customers."
        meta={
          typeof total === "number" ? (
            <Badge tone="brand">
              {total} {filtersActive ? "matching" : "open"}{" "}
              {total === 1 ? "job" : "jobs"}
            </Badge>
          ) : null
        }
      />

      <JobFilters
        key={filterKey}
        variant="browse"
        applied={filters}
        active={filtersActive}
        onApply={applyFilters}
        onClear={clearFilters}
      />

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

      {!error && !data && <LoadingBlock label="Loading jobs..." />}

      {!error && data && jobs.length === 0 && total === 0 && filtersActive && (
        <EmptyState
          title="No jobs match your search"
          description="Try different words, or widen the filters."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear search and filters
            </Button>
          }
        />
      )}

      {!error && data && jobs.length === 0 && total === 0 && !filtersActive && (
        <EmptyState
          title="No open jobs right now"
          description="New jobs show up here as soon as customers publish them. Check back soon."
          action={
            <Button variant="secondary" onClick={reload}>
              Refresh
            </Button>
          }
        />
      )}

      {!error && data && jobs.length === 0 && total > 0 && (
        <EmptyState
          title="That page is empty"
          description="There are no jobs on this page."
          action={
            <Button
              as={Link}
              to={{ search: filterKey ? `?${filterKey}` : "" }}
              variant="secondary"
            >
              Go to the first page
            </Button>
          }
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
                <JobCard
                  job={job}
                  to={`/worker/jobs/${job.id}`}
                  variant="public"
                />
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

export default BrowseJobsPage;

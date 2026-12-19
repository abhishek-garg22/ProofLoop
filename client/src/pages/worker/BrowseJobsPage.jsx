import { Link, useSearchParams } from "react-router-dom";
import { listOpenJobs } from "../../services/jobs";
import { useFetch } from "../../hooks/useFetch";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import JobCard from "../../components/jobs/JobCard";

const PAGE_SIZE = 9;

function BrowseJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // The page number lives in the URL, so reload and the Back button work.
  const pageNumber = Number(searchParams.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  const { data, error, loading, reload } = useFetch(
    () => listOpenJobs({ page, limit: PAGE_SIZE }),
    String(page),
  );

  const goToPage = (nextPage) => {
    setSearchParams(nextPage > 1 ? { page: String(nextPage) } : {});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const jobs = data?.jobs ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total;

  return (
    <div>
      <PageHeader
        title="Find jobs"
        subtitle="Browse open jobs posted by customers."
        meta={
          typeof total === "number" ? (
            <Badge tone="brand">
              {total} open {total === 1 ? "job" : "jobs"}
            </Badge>
          ) : null
        }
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

      {!error && data && jobs.length === 0 && total === 0 && (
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
            <Button as={Link} to={{ search: "" }} variant="secondary">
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

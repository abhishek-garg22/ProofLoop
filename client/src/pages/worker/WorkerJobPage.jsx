import { Link, useParams } from "react-router-dom";
import { getJob } from "../../services/jobs";
import { useFetch } from "../../hooks/useFetch";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import JobDetails from "../../components/jobs/JobDetails";
import { formatDate, getCategoryLabel } from "../../utils/jobOptions";

function WorkerJobPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch(() => getJob(id), id);

  if (error?.status === 404) {
    return (
      <EmptyState
        title="This job isn't available"
        description="It may have been closed, or it may no longer exist."
        action={
          <Button as={Link} to="/worker/jobs" variant="secondary">
            Find other jobs
          </Button>
        }
      />
    );
  }

  if (error) {
    return (
      <Alert variant="error">
        <p>{error.message}</p>
        <div className="mt-3 flex gap-3">
          <Button size="sm" variant="secondary" onClick={reload}>
            Try again
          </Button>
          <Button as={Link} to="/worker/jobs" size="sm" variant="ghost">
            Back to jobs
          </Button>
        </div>
      </Alert>
    );
  }

  // Also covers moving from one job to another while the new one loads.
  if (!data || data.job.id.toLowerCase() !== id.toLowerCase()) {
    return <LoadingBlock label="Loading job..." />;
  }

  const { job } = data;

  return (
    <div aria-busy={loading}>
      <PageHeader
        title={job.title}
        subtitle={`Posted by ${job.customer?.name ?? "a customer"} · Published ${formatDate(job.publishedAt)}`}
        backTo="/worker/jobs"
        backLabel="Find jobs"
        meta={<Badge tone="brand">{getCategoryLabel(job.category)}</Badge>}
      />

      <JobDetails job={job} variant="public" />
    </div>
  );
}

export default WorkerJobPage;

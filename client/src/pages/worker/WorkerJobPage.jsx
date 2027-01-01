import { Link, useParams } from "react-router-dom";
import { getJob } from "../../services/jobs";
import { listMyApplications } from "../../services/applications";
import { listMyInvitations } from "../../services/invitations";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import ApplyPanel from "../../components/applications/ApplyPanel";
import JobDetails from "../../components/jobs/JobDetails";
import JobStatusBadge from "../../components/jobs/JobStatusBadge";
import { formatDate, getCategoryLabel } from "../../utils/jobOptions";

function WorkerJobPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useFetch(() => getJob(id), id);

  // The worker's own application and pending invitation for THIS job (at most one of each).
  const applications = useFetch(
    () => listMyApplications({ job: id, limit: 1 }),
    id,
  );
  const invitations = useFetch(
    () => listMyInvitations({ job: id, status: "pending", limit: 1 }),
    id,
  );

  const reloadMine = () => {
    applications.reload();
    invitations.reload();
  };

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
  const assignedToMe =
    job.status === "assigned" && job.assignedWorker?.id === user.id;
  const mineError = applications.error || invitations.error;
  const mineReady = applications.data && invitations.data;

  let applyArea;
  if (assignedToMe) {
    applyArea = (
      <Alert variant="success" className="mb-6">
        You were selected for this job.
      </Alert>
    );
  } else if (mineError) {
    applyArea = (
      <Alert variant="error" className="mb-6">
        <p>{mineError.message}</p>
        <div className="mt-3">
          <Button size="sm" variant="secondary" onClick={reloadMine}>
            Try again
          </Button>
        </div>
      </Alert>
    );
  } else if (mineReady) {
    applyArea = (
      <ApplyPanel
        job={job}
        application={applications.data.applications[0] ?? null}
        invitation={invitations.data.invitations[0] ?? null}
        onChanged={reloadMine}
      />
    );
  } else {
    applyArea = (
      <LoadingBlock label="Checking your application..." className="py-6" />
    );
  }

  return (
    <div aria-busy={loading}>
      <PageHeader
        title={job.title}
        subtitle={`Posted by ${job.customer?.name ?? "a customer"} · Published ${formatDate(job.publishedAt)}`}
        backTo="/worker/jobs"
        backLabel="Find jobs"
        meta={
          <>
            <Badge tone="brand">{getCategoryLabel(job.category)}</Badge>
            {assignedToMe && <JobStatusBadge status="assigned" />}
          </>
        }
      />

      {applyArea}

      <JobDetails job={job} variant="public" />
    </div>
  );
}

export default WorkerJobPage;

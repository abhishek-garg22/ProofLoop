import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { closeJob, getJob, publishJob } from "../../services/jobs";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import ApplicantsSection from "../../components/applications/ApplicantsSection";
import SelectedWorkerCard from "../../components/applications/SelectedWorkerCard";
import SentInvitations from "../../components/invitations/SentInvitations";
import JobDetails from "../../components/jobs/JobDetails";
import JobStatusBadge from "../../components/jobs/JobStatusBadge";
import StatusHistory from "../../components/jobs/StatusHistory";
import {
  canCloseJob,
  canEditJob,
  canPublishJob,
  formatDate,
  getCategoryLabel,
  toDateInputValue,
  todayUtc,
} from "../../utils/jobOptions";

const STATUS_NOTICES = {
  draft: {
    variant: "info",
    text: "This job is a draft. Only you can see it. Publish it when you're ready so workers can find it.",
  },
  open: {
    variant: "success",
    text: "This job is published and workers can see it. Its title, category and budget are locked.",
  },
  assigned: {
    variant: "info",
    text: "A worker has been selected. The job is no longer listed for other workers. Release the worker to open it again.",
  },
  in_progress: { variant: "info", text: "This job is in progress." },
  completed: { variant: "success", text: "This job is completed." },
  cancelled: {
    variant: "warning",
    text: "This job was closed. Workers can no longer see it, and it cannot be changed.",
  },
};

// What each confirmed action calls, and what the user is told afterwards.
const ACTIONS = {
  publish: {
    request: publishJob,
    success: "Job published. Workers can now see it.",
  },
  close: { request: closeJob, success: "Job closed." },
};

const DEADLINE_TOO_SOON_TEXT =
  "The deadline has passed or is today. Set a later deadline before publishing.";

function CustomerJobPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useFetch(
    () => getJob(id),
    id,
  );
  const [dialog, setDialog] = useState(null); // null, "publish" or "close"
  const [acting, setActing] = useState(false);
  const [deadlineProblem, setDeadlineProblem] = useState("");

  // After selecting or releasing a worker: show the job the server returned, or reload when
  // the screen turned out to be stale (null).
  const handleJobChanged = (updatedJob) => {
    if (updatedJob) {
      setData({ job: updatedJob });
    } else {
      reload();
    }
  };

  // Runs the confirmed action. On success the page shows the job the server returned.
  const runAction = async (name) => {
    setActing(true);

    try {
      const result = await ACTIONS[name].request(id);
      setData(result);
      setDeadlineProblem("");
      toast.success(ACTIONS[name].success);
    } catch (err) {
      if (err.errors?.deadline) {
        setDeadlineProblem(err.errors.deadline);
      } else {
        toast.error(err.message);
      }

      // 409 / 404: what is on screen is out of date (changed in another tab or removed). Reload it.
      if (err.status === 409 || err.status === 404) {
        reload();
      }
    } finally {
      setActing(false);
      setDialog(null);
    }
  };

  if (error?.status === 404) {
    return (
      <EmptyState
        title="Job not found"
        description="It may have been removed, or it may not belong to your account."
        action={
          <Button as={Link} to="/customer/jobs" variant="secondary">
            Back to my jobs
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
          <Button as={Link} to="/customer/jobs" size="sm" variant="ghost">
            Back to my jobs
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
  const notice = STATUS_NOTICES[job.status];
  const editPath = `/customer/jobs/${job.id}/edit`;
  const hasBeenPublished = job.status !== "draft";

  // The server only publishes jobs whose deadline is after today, so say so before the user tries.
  const deadlineTooSoon =
    canPublishJob(job.status) && toDateInputValue(job.deadline) <= todayUtc();
  const deadlineIssue =
    deadlineProblem || (deadlineTooSoon ? DEADLINE_TOO_SOON_TEXT : "");

  const hasActions =
    canEditJob(job.status) ||
    canCloseJob(job.status) ||
    canPublishJob(job.status);

  return (
    <div aria-busy={loading || acting}>
      <PageHeader
        title={job.title}
        subtitle={`Created ${formatDate(job.createdAt)}`}
        backTo="/customer/jobs"
        backLabel="My jobs"
        meta={
          <>
            <JobStatusBadge status={job.status} />
            <Badge tone="brand">{getCategoryLabel(job.category)}</Badge>
          </>
        }
        actions={
          hasActions ? (
            <>
              {canEditJob(job.status) && (
                <Button as={Link} to={editPath} variant="secondary">
                  Edit
                </Button>
              )}
              {canCloseJob(job.status) && (
                <Button variant="ghost" onClick={() => setDialog("close")}>
                  Close job
                </Button>
              )}
              {canPublishJob(job.status) && (
                <Button
                  onClick={() => setDialog("publish")}
                  disabled={deadlineTooSoon}
                >
                  Publish
                </Button>
              )}
            </>
          ) : null
        }
      />

      {notice && (
        <Alert variant={notice.variant} className="mb-4">
          {notice.text}
        </Alert>
      )}

      {deadlineIssue && (
        <Alert variant="warning" className="mb-6">
          <p>{deadlineIssue}</p>
          <div className="mt-3">
            <Button as={Link} to={editPath} size="sm" variant="secondary">
              Edit the deadline
            </Button>
          </div>
        </Alert>
      )}

      {job.status === "assigned" && (
        <SelectedWorkerCard job={job} onReleased={handleJobChanged} />
      )}

      <JobDetails job={job} variant="owner">
        {hasBeenPublished && (
          <ApplicantsSection
            key={job.status}
            job={job}
            onJobChanged={handleJobChanged}
          />
        )}
        {hasBeenPublished && <SentInvitations job={job} />}
        <StatusHistory history={job.statusHistory} currentUserId={user.id} />
      </JobDetails>

      <ConfirmDialog
        open={dialog === "publish"}
        variant="primary"
        title="Publish this job?"
        confirmLabel="Publish job"
        loading={acting}
        onConfirm={() => runAction("publish")}
        onCancel={() => setDialog(null)}
      >
        Workers will be able to see this job. After publishing, its title,
        category and budget can no longer be changed.
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "close"}
        variant="danger"
        title="Close this job?"
        confirmLabel="Close job"
        loading={acting}
        onConfirm={() => runAction("close")}
        onCancel={() => setDialog(null)}
      >
        {job.status === "draft"
          ? "This draft will be discarded. A closed job cannot be reopened."
          : "Workers will no longer see this job. A closed job cannot be reopened."}
      </ConfirmDialog>
    </div>
  );
}

export default CustomerJobPage;

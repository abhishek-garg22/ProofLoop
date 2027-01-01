import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { getJob } from "../../services/jobs";
import { sendInvitation } from "../../services/invitations";
import { listWorkers } from "../../services/workers";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import FormField from "../../components/ui/FormField";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import InviteDialog from "../../components/workers/InviteDialog";
import WorkerCard from "../../components/workers/WorkerCard";

const PAGE_SIZE = 10;
const MAX_PENDING = 10; // mirrors the server limit of pending invitations per job

function InviteWorkersPage() {
  const { id } = useParams();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [inviting, setInviting] = useState(null);

  const search = searchParams.get("search") ?? "";
  const pageNumber = Number(searchParams.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const [term, setTerm] = useState(search);

  const jobFetch = useFetch(() => getJob(id), id);
  const workersFetch = useFetch(
    () => listWorkers({ search, jobId: id, page, limit: PAGE_SIZE }),
    `${search}:${page}`,
  );

  const backPath = `/customer/jobs/${id}`;

  if (jobFetch.error?.status === 404) {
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

  if (jobFetch.error) {
    return (
      <Alert variant="error">
        <p>{jobFetch.error.message}</p>
        <div className="mt-3">
          <Button size="sm" variant="secondary" onClick={jobFetch.reload}>
            Try again
          </Button>
        </div>
      </Alert>
    );
  }

  if (
    !jobFetch.data ||
    jobFetch.data.job.id.toLowerCase() !== id.toLowerCase()
  ) {
    return <LoadingBlock label="Loading job..." />;
  }

  const { job } = jobFetch.data;

  if (job.status !== "open") {
    return (
      <EmptyState
        title="Only open jobs can receive invitations"
        description={`This job is ${job.status.replace("_", " ")}.`}
        action={
          <Button as={Link} to={backPath} variant="secondary">
            Back to the job
          </Button>
        }
      />
    );
  }

  const pending = job.pendingInvitationCount ?? 0;
  const limitReached = pending >= MAX_PENDING;

  const handleSearch = (event) => {
    event.preventDefault();
    const trimmed = term.trim();
    setSearchParams(trimmed ? { search: trimmed } : {});
  };

  const goToPage = (nextPage) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (nextPage > 1) params.set("page", String(nextPage));
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleInvite = async (message) => {
    const body = { workerId: inviting.id };
    if (message) body.message = message;

    try {
      await sendInvitation(id, body);
    } catch (err) {
      if (err.status === 409 || err.status === 404) {
        workersFetch.reload(); // what is on screen was out of date
        jobFetch.reload();
      }
      throw err; // the dialog shows the message
    }

    toast.success(`Invitation sent to ${inviting.name}.`);
    setInviting(null);
    workersFetch.reload();
    jobFetch.reload();
  };

  const canInvite = (worker) =>
    !limitReached &&
    !worker.invitation &&
    worker.application !== "pending" &&
    worker.application !== "selected";

  const workers = workersFetch.data?.workers ?? [];

  return (
    <div>
      <PageHeader
        title="Invite workers"
        subtitle={job.title}
        backTo={backPath}
        backLabel="Back to the job"
        meta={
          <Badge tone={limitReached ? "red" : "brand"}>
            {pending}/{MAX_PENDING} pending invitations
          </Badge>
        }
      />

      {limitReached && (
        <Alert variant="warning" className="mb-6">
          You have reached the limit of {MAX_PENDING} pending invitations for
          this job. Cancel one to invite someone else.
        </Alert>
      )}

      <form
        onSubmit={handleSearch}
        role="search"
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <FormField
            label="Search workers"
            name="search"
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Name, profession or city"
            autoComplete="off"
            required
          />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {workersFetch.error && (
        <Alert variant="error">
          <p>{workersFetch.error.message}</p>
          <div className="mt-3">
            <Button size="sm" variant="secondary" onClick={workersFetch.reload}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {!workersFetch.error && !workersFetch.data && (
        <LoadingBlock label="Loading workers..." />
      )}

      {!workersFetch.error && workersFetch.data && workers.length === 0 && (
        <EmptyState
          title="No workers found"
          description={
            search
              ? "Try a different name, profession or city."
              : "There are no workers yet."
          }
          action={
            search ? (
              <Button as={Link} to={{ search: "" }} variant="secondary">
                Clear search
              </Button>
            ) : null
          }
        />
      )}

      {!workersFetch.error && workersFetch.data && workers.length > 0 && (
        <div
          aria-busy={workersFetch.loading}
          className={
            workersFetch.loading ? "opacity-60 transition-opacity" : ""
          }
        >
          <ul className="space-y-3">
            {workers.map((worker) => (
              <li key={worker.id}>
                <WorkerCard
                  worker={worker}
                  canInvite={canInvite(worker)}
                  onInvite={setInviting}
                />
              </li>
            ))}
          </ul>

          <Pagination
            pagination={workersFetch.data.pagination}
            onPageChange={goToPage}
            disabled={workersFetch.loading}
          />
        </div>
      )}

      {inviting && (
        <InviteDialog
          worker={inviting}
          onInvite={handleInvite}
          onCancel={() => setInviting(null)}
        />
      )}
    </div>
  );
}

export default InviteWorkersPage;

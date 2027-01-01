import { useState } from "react";
import {
  listJobApplications,
  selectApplication,
} from "../../services/applications";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import LoadingBlock from "../ui/LoadingBlock";
import Pagination from "../ui/Pagination";
import ApplicantCard from "./ApplicantCard";

const PAGE_SIZE = 10;

// Props: job, onJobChanged(updatedJob | null). Called with the job the server returned after a
// selection, or with null when the screen was stale and the job should be reloaded.
function ApplicantsSection({ job, onJobChanged }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [selecting, setSelecting] = useState(null);
  const [acting, setActing] = useState(false);

  const { data, error, loading, reload } = useFetch(
    () => listJobApplications(job.id, { page, limit: PAGE_SIZE }),
    String(page),
  );

  const confirmSelect = async () => {
    setActing(true);
    try {
      const result = await selectApplication(selecting.id);
      onJobChanged(result.job);
      toast.success(`${selecting.worker.name} was selected for this job.`);
    } catch (err) {
      toast.error(err.message);
      if (err.status === 409 || err.status === 404) onJobChanged(null);
    } finally {
      setActing(false);
      setSelecting(null);
      reload();
    }
  };

  const applications = data?.applications ?? [];
  const total = data?.pagination.total;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Applicants{typeof total === "number" ? ` (${total})` : ""}
      </h2>

      <div className="mt-4">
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

        {!error && !data && (
          <LoadingBlock label="Loading applicants..." className="py-6" />
        )}

        {!error && data && applications.length === 0 && (
          <p className="text-sm text-slate-500">
            No applications yet.
            {job.status === "open" &&
              " Workers can apply while the job is open, or you can invite them."}
          </p>
        )}

        {!error && data && applications.length > 0 && (
          <div
            aria-busy={loading}
            className={loading ? "opacity-60 transition-opacity" : ""}
          >
            <ul className="space-y-3">
              {applications.map((application) => (
                <li key={application.id}>
                  <ApplicantCard
                    application={application}
                    job={job}
                    canSelect={job.status === "open"}
                    onSelect={setSelecting}
                  />
                </li>
              ))}
            </ul>

            <Pagination
              pagination={data.pagination}
              onPageChange={setPage}
              disabled={loading}
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={selecting !== null}
        title="Select this worker?"
        confirmLabel="Select worker"
        loading={acting}
        onConfirm={confirmSelect}
        onCancel={() => setSelecting(null)}
      >
        {selecting
          ? `The job will become assigned to ${selecting.worker.name}. Other applications stay as they are, and you can release the worker later to open the job again.`
          : ""}
      </ConfirmDialog>
    </section>
  );
}

export default ApplicantsSection;

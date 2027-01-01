import { useState } from "react";
import { listJobApplications } from "../../services/applications";
import { releaseJob } from "../../services/jobs";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import { getInitials } from "../../utils/jobOptions";

// Props: job (assigned), onReleased(updatedJob | null) like ApplicantsSection's onJobChanged.
function SelectedWorkerCard({ job, onReleased }) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [acting, setActing] = useState(false);

  const { data, error, reload } = useFetch(
    () => listJobApplications(job.id, { status: "selected", limit: 1 }),
    job.id,
  );
  const worker = data?.applications[0]?.worker;

  const release = async () => {
    setActing(true);
    try {
      const result = await releaseJob(job.id);
      onReleased(result.job);
      toast.success("Worker released. The job is open again.");
    } catch (err) {
      toast.error(err.message);
      if (err.status === 409 || err.status === 404) onReleased(null);
    } finally {
      setActing(false);
      setConfirming(false);
    }
  };

  if (error) {
    return (
      <Alert variant="error" className="mb-6">
        <p>{error.message}</p>
        <div className="mt-3">
          <Button size="sm" variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      </Alert>
    );
  }

  const years = worker?.experienceYears;
  const details = worker
    ? [
        worker.profession,
        worker.city,
        years != null
          ? `${years} ${years === 1 ? "year" : "years"} experience`
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <section className="mb-6 rounded-xl border border-green-300 bg-green-50/40 p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-green-800">
        Selected worker
      </h2>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-sm font-semibold text-green-800">
            {worker ? getInitials(worker.name) : "…"}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">
              {worker ? worker.name : "Loading..."}
            </p>
            <p className="truncate text-xs text-slate-500">{details}</p>
          </div>
        </div>

        <Button
          variant="secondary"
          onClick={() => setConfirming(true)}
          disabled={!worker}
        >
          Release worker
        </Button>
      </div>

      <ConfirmDialog
        open={confirming}
        variant="danger"
        title="Release this worker?"
        confirmLabel="Release worker"
        loading={acting}
        onConfirm={release}
        onCancel={() => setConfirming(false)}
      >
        {worker
          ? `${worker.name} will be released and the job will be open again.`
          : "The job will be open again."}{" "}
        Their application goes back to pending, and other workers can apply.
      </ConfirmDialog>
    </section>
  );
}

export default SelectedWorkerCard;

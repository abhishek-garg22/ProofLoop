import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiRequestError } from "../../services/api";
import { getJob, updateJob } from "../../services/jobs";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import JobForm from "../../components/jobs/JobForm";
import JobStatusBadge from "../../components/jobs/JobStatusBadge";
import { EDITABLE_JOB_FIELDS, canEditJob } from "../../utils/jobOptions";
import {
  JOB_FORM_FIELDS,
  buildJobChanges,
  jobToFormValues,
} from "../../utils/jobValidators";

// The API edits "budget" as one field; the form has two inputs for it.
const API_TO_FORM_FIELDS = {
  title: ["title"],
  description: ["description"],
  category: ["category"],
  skills: ["skills"],
  budget: ["budgetAmount", "budgetCurrency"],
  deadline: ["deadline"],
};

// The form fields the backend does NOT allow to change in this status.
const getLockedFormFields = (status) => {
  const editable = (EDITABLE_JOB_FIELDS[status] ?? []).flatMap(
    (field) => API_TO_FORM_FIELDS[field],
  );
  return JOB_FORM_FIELDS.filter((field) => !editable.includes(field));
};

const EDIT_BLOCKED_REASONS = {
  in_progress: "A job that is in progress can't be edited.",
  completed: "A completed job can't be edited.",
  cancelled: "A closed job can't be edited.",
};

function EditJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, error, reload } = useFetch(() => getJob(id), id);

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

  if (!data || data.job.id.toLowerCase() !== id.toLowerCase()) {
    return <LoadingBlock label="Loading job..." />;
  }

  const { job } = data;
  const jobPath = `/customer/jobs/${job.id}`;

  if (!canEditJob(job.status)) {
    return (
      <EmptyState
        title="This job can't be edited"
        description={
          EDIT_BLOCKED_REASONS[job.status] ??
          "This job can't be edited in its current status."
        }
        action={
          <Button as={Link} to={jobPath} variant="secondary">
            Back to the job
          </Button>
        }
      />
    );
  }

  const handleSubmit = async (values) => {
    const changes = buildJobChanges(
      job,
      values,
      EDITABLE_JOB_FIELDS[job.status],
    );

    if (Object.keys(changes).length === 0) {
      // JobForm shows this message above the form.
      throw new ApiRequestError("You haven't changed anything yet.");
    }

    await updateJob(job.id, changes);

    toast.success("Changes saved.");
    navigate(jobPath);
  };

  return (
    <div>
      <PageHeader
        title="Edit job"
        subtitle={job.title}
        backTo={jobPath}
        backLabel="Back to job"
        meta={<JobStatusBadge status={job.status} />}
      />

      {job.status === "open" && (
        <Alert variant="info" className="mb-6">
          This job is published. You can update the description, skills and
          deadline. The title, category and budget are locked so that workers
          always see the same terms.
        </Alert>
      )}

      <JobForm
        key={job.id}
        initialValues={jobToFormValues(job)}
        lockedFields={getLockedFormFields(job.status)}
        lockedReason="Locked because this job is published."
        validateOnlyChanged
        submitLabel="Save changes"
        submittingLabel="Saving..."
        cancelTo={jobPath}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

export default EditJobPage;

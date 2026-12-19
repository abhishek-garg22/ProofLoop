import { useNavigate } from "react-router-dom";
import { createJob } from "../../services/jobs";
import { useToast } from "../../hooks/useToast";
import PageHeader from "../../components/ui/PageHeader";
import JobForm from "../../components/jobs/JobForm";
import { buildJobPayload } from "../../utils/jobValidators";

function NewJobPage() {
  const navigate = useNavigate();
  const toast = useToast();

  // JobForm shows any server error itself: it only needs this function to throw.
  const handleSubmit = async (values) => {
    const { job } = await createJob(buildJobPayload(values));

    toast.success("Draft saved. Review it, then publish when you're ready.");
    navigate(`/customer/jobs/${job.id}`);
  };

  return (
    <div>
      <PageHeader
        title="Post a job"
        subtitle="Your job is saved as a draft first. Nobody else can see it until you publish it."
        backTo="/customer/jobs"
        backLabel="My jobs"
      />

      <JobForm onSubmit={handleSubmit} cancelTo="/customer/jobs" />
    </div>
  );
}

export default NewJobPage;

import Badge from "../ui/Badge";
import { getStatusInfo } from "../../utils/jobOptions";

// The one place that decides how a job status looks (label and color).
function JobStatusBadge({ status, className = "" }) {
  const { label, tone } = getStatusInfo(status);

  return (
    <Badge tone={tone} dot className={className}>
      {label}
    </Badge>
  );
}

export default JobStatusBadge;

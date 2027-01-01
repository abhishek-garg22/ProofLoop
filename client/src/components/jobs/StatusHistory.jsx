import Badge from "../ui/Badge";
import { formatDateTime, getStatusInfo } from "../../utils/jobOptions";

// What each status change means in plain words.
const EVENT_TEXT = {
  draft: "Created as a draft",
  open: "Published",
  assigned: "Worker selected",
  in_progress: "Work started",
  completed: "Marked as completed",
  cancelled: "Closed",
};

const DOT_COLORS = {
  slate: "bg-slate-400",
  green: "bg-green-500",
  amber: "bg-amber-500",
  indigo: "bg-indigo-500",
  teal: "bg-teal-500",
  red: "bg-red-500",
};

// A vertical timeline of a job's status changes, newest first. Only the owner's response
// contains the history. `currentUserId` lets it say "by you".
function StatusHistory({ history, currentUserId }) {
  if (!history || history.length === 0) {
    return null;
  }

  const entries = [...history].reverse();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Status history
      </h2>

      <ol className="mt-5">
        {entries.map((entry, index) => {
          const { label, tone } = getStatusInfo(entry.status);
          const isLast = index === entries.length - 1;
          const chronologicalIndex = history.length - 1 - index;

          // The first "open" is the publication; a later one means the worker was released.
          const text =
            entry.status === "open" && chronologicalIndex > 0
              ? "Worker released, job reopened"
              : (EVENT_TEXT[entry.status] ?? label);

          return (
            <li
              key={`${entry.status}-${entry.changedAt}`}
              className="relative flex gap-4 pb-6 last:pb-0"
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-[6px] top-5 w-px bg-slate-200"
                />
              )}

              <span
                aria-hidden="true"
                className={`relative mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-white ${
                  DOT_COLORS[tone] ?? DOT_COLORS.slate
                }`}
              />

              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                  {text}
                  {index === 0 && <Badge tone="brand">Current</Badge>}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatDateTime(entry.changedAt)}
                  {entry.changedBy === currentUserId && " · by you"}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default StatusHistory;

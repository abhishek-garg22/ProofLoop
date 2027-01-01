import { useState } from "react";
import { Link } from "react-router-dom";
import {
  cancelInvitation,
  listJobInvitations,
} from "../../services/invitations";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../ui/Alert";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import LoadingBlock from "../ui/LoadingBlock";
import { formatDate } from "../../utils/jobOptions";
import { INVITATION_STATUSES } from "../../utils/applicationOptions";

const LIMIT = 20;

// The invitations the owner sent for a job, with Cancel for pending ones.
function SentInvitations({ job }) {
  const toast = useToast();
  const [cancelling, setCancelling] = useState(null);
  const [acting, setActing] = useState(false);

  const { data, error, reload } = useFetch(
    () => listJobInvitations(job.id, { limit: LIMIT }),
    job.id,
  );

  const confirmCancel = async () => {
    setActing(true);
    try {
      await cancelInvitation(cancelling.id);
      toast.success("Invitation cancelled.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActing(false);
      setCancelling(null);
      reload();
    }
  };

  const invitations = data?.invitations ?? [];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Invitations
        </h2>
        {job.status === "open" && (
          <Button
            as={Link}
            to={`/customer/jobs/${job.id}/invite`}
            size="sm"
            variant="secondary"
          >
            Invite workers
          </Button>
        )}
      </div>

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
          <LoadingBlock label="Loading invitations..." className="py-6" />
        )}

        {!error && data && invitations.length === 0 && (
          <p className="text-sm text-slate-500">
            You haven&apos;t invited anyone to this job.
          </p>
        )}

        {!error && data && invitations.length > 0 && (
          <>
            <ul className="divide-y divide-slate-100">
              {invitations.map((invitation) => {
                const status = INVITATION_STATUSES[invitation.status] ?? {
                  label: invitation.status,
                  tone: "slate",
                };

                return (
                  <li
                    key={invitation.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {invitation.worker.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {[
                          invitation.worker.profession,
                          `Invited ${formatDate(invitation.createdAt)}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge tone={status.tone} dot>
                        {status.label}
                      </Badge>
                      {invitation.status === "pending" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setCancelling(invitation)}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {data.pagination.total > LIMIT && (
              <p className="mt-3 text-xs text-slate-500">
                Showing the {LIMIT} most recent invitations.
              </p>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={cancelling !== null}
        variant="danger"
        title="Cancel this invitation?"
        confirmLabel="Cancel invitation"
        loading={acting}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      >
        {cancelling
          ? `${cancelling.worker.name} will no longer be able to accept it. `
          : ""}
        You cannot invite the same worker to this job again.
      </ConfirmDialog>
    </section>
  );
}

export default SentInvitations;

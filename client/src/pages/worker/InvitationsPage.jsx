import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  acceptInvitation,
  declineInvitation,
  listMyInvitations,
} from "../../services/invitations";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import AcceptInvitationDialog from "../../components/invitations/AcceptInvitationDialog";
import InvitationCard from "../../components/invitations/InvitationCard";

const PAGE_SIZE = 10;

// "Pending" is the default tab (no parameter); "All" is ?status=all.
const TABS = [
  { key: "pending", label: "Pending", search: "" },
  { key: "all", label: "All", search: "?status=all" },
];

function InvitationsPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [accepting, setAccepting] = useState(null);
  const [declining, setDeclining] = useState(null);
  const [acting, setActing] = useState(false);

  const showAll = searchParams.get("status") === "all";
  const pageNumber = Number(searchParams.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  const { data, error, loading, reload } = useFetch(
    () =>
      listMyInvitations({
        status: showAll ? undefined : "pending",
        page,
        limit: PAGE_SIZE,
      }),
    `${showAll}:${page}`,
  );

  const goToPage = (nextPage) => {
    const params = new URLSearchParams();
    if (showAll) params.set("status", "all");
    if (nextPage > 1) params.set("page", String(nextPage));
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAccept = async (payload) => {
    try {
      await acceptInvitation(accepting.id, payload);
    } catch (err) {
      if (err.status === 409 || err.status === 404) reload(); // the list was out of date
      throw err; // the dialog shows the message
    }

    toast.success("Invitation accepted. Your application was sent.");
    setAccepting(null);
    reload();
  };

  const confirmDecline = async () => {
    setActing(true);
    try {
      await declineInvitation(declining.id);
      toast.success("Invitation declined.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActing(false);
      setDeclining(null);
      reload();
    }
  };

  const invitations = data?.invitations ?? [];
  const pagination = data?.pagination;

  return (
    <div>
      <PageHeader
        title="Invitations"
        subtitle="Customers who want you to apply for their jobs."
      />

      <nav
        aria-label="Filter invitations"
        className="-mb-px mb-6 flex gap-1 border-b border-slate-200"
      >
        {TABS.map((tab) => {
          const active = (tab.key === "all") === showAll;

          return (
            <Link
              key={tab.key}
              to={{ search: tab.search }}
              aria-current={active ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                active
                  ? "border-brand-600 text-brand-700"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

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

      {!error && !data && <LoadingBlock label="Loading invitations..." />}

      {!error && data && invitations.length === 0 && (
        <EmptyState
          title={showAll ? "No invitations yet" : "No pending invitations"}
          description="When a customer invites you to a job, it shows up here."
          action={
            showAll ? (
              <Button as={Link} to="/worker/jobs" variant="secondary">
                Find jobs
              </Button>
            ) : (
              <Button
                as={Link}
                to={{ search: "?status=all" }}
                variant="secondary"
              >
                View all invitations
              </Button>
            )
          }
        />
      )}

      {!error && data && invitations.length > 0 && (
        <div
          aria-busy={loading}
          className={loading ? "opacity-60 transition-opacity" : ""}
        >
          <ul className="space-y-4">
            {invitations.map((invitation) => (
              <li key={invitation.id}>
                <InvitationCard
                  invitation={invitation}
                  onAccept={setAccepting}
                  onDecline={setDeclining}
                />
              </li>
            ))}
          </ul>

          <Pagination
            pagination={pagination}
            onPageChange={goToPage}
            disabled={loading}
          />
        </div>
      )}

      {accepting && (
        <AcceptInvitationDialog
          invitation={accepting}
          onAccept={handleAccept}
          onCancel={() => setAccepting(null)}
        />
      )}

      <ConfirmDialog
        open={declining !== null}
        variant="danger"
        title="Decline this invitation?"
        confirmLabel="Decline invitation"
        loading={acting}
        onConfirm={confirmDecline}
        onCancel={() => setDeclining(null)}
      >
        The customer will see that you declined. You can still apply to the job
        yourself while it is open.
      </ConfirmDialog>
    </div>
  );
}

export default InvitationsPage;

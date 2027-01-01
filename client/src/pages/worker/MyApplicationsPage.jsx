import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  listMyApplications,
  withdrawApplication,
} from "../../services/applications";
import { useFetch } from "../../hooks/useFetch";
import { useToast } from "../../hooks/useToast";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import LoadingBlock from "../../components/ui/LoadingBlock";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import ApplicationCard from "../../components/applications/ApplicationCard";
import { APPLICATION_TABS } from "../../utils/applicationOptions";

const PAGE_SIZE = 10;

const buildSearch = (status, page) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  return query ? `?${query}` : "";
};

function EmptyApplications({ status, total }) {
  if (total > 0) {
    return (
      <EmptyState
        title="That page is empty"
        action={
          <Button
            as={Link}
            to={{ search: buildSearch(status, 1) }}
            variant="secondary"
          >
            Go to the first page
          </Button>
        }
      />
    );
  }

  if (status) {
    return (
      <EmptyState
        title={`No ${status} applications`}
        action={
          <Button as={Link} to={{ search: "" }} variant="secondary">
            Show all applications
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      title="You haven't applied to any jobs yet"
      description="Browse open jobs and send your first application."
      action={
        <Button as={Link} to="/worker/jobs">
          Find jobs
        </Button>
      }
    />
  );
}

function MyApplicationsPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [withdrawing, setWithdrawing] = useState(null);
  const [acting, setActing] = useState(false);

  const statusParam = searchParams.get("status");
  const status = APPLICATION_TABS.some(
    (tab) => tab.value && tab.value === statusParam,
  )
    ? statusParam
    : "";
  const pageNumber = Number(searchParams.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  const { data, error, loading, reload } = useFetch(
    () => listMyApplications({ status, page, limit: PAGE_SIZE }),
    `${status}:${page}`,
  );

  const goToPage = (nextPage) => {
    setSearchParams(new URLSearchParams(buildSearch(status, nextPage)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirmWithdraw = async () => {
    setActing(true);
    try {
      await withdrawApplication(withdrawing.id);
      toast.success("Application withdrawn.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActing(false);
      setWithdrawing(null);
      reload(); // also refreshes a stale list after a 409
    }
  };

  const applications = data?.applications ?? [];
  const pagination = data?.pagination;

  return (
    <div>
      <PageHeader
        title="My applications"
        subtitle="Track the jobs you have applied to."
      />

      <nav
        aria-label="Filter applications by status"
        className="-mb-px mb-6 flex gap-1 overflow-x-auto border-b border-slate-200"
      >
        {APPLICATION_TABS.map((tab) => {
          const active = tab.value === status;

          return (
            <Link
              key={tab.value || "all"}
              to={{ search: buildSearch(tab.value, 1) }}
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

      {!error && !data && <LoadingBlock label="Loading your applications..." />}

      {!error && data && applications.length === 0 && (
        <EmptyApplications status={status} total={pagination.total} />
      )}

      {!error && data && applications.length > 0 && (
        <div
          aria-busy={loading}
          className={loading ? "opacity-60 transition-opacity" : ""}
        >
          <ul className="space-y-4">
            {applications.map((application) => (
              <li key={application.id}>
                <ApplicationCard
                  application={application}
                  onWithdraw={setWithdrawing}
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

      <ConfirmDialog
        open={withdrawing !== null}
        variant="danger"
        title="Withdraw your application?"
        confirmLabel="Withdraw"
        loading={acting}
        onConfirm={confirmWithdraw}
        onCancel={() => setWithdrawing(null)}
      >
        {withdrawing?.job?.title
          ? `Your application for "${withdrawing.job.title}" will no longer count as active.`
          : "Your application will no longer count as active."}{" "}
        You can apply again while the job is open.
      </ConfirmDialog>
    </div>
  );
}

export default MyApplicationsPage;

import { Link } from "react-router-dom";

function ForbiddenPage() {
  return (
    <section className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Error 403
      </p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">Access denied</h1>
      <p className="mt-2 text-slate-500">
        Your account type does not have access to this page.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
      >
        Back to your dashboard
      </Link>
    </section>
  );
}

export default ForbiddenPage;

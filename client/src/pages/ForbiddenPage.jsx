import { Link } from "react-router-dom";

function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 text-center shadow-md">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Error 403
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Access denied
        </h1>
        <p className="mt-2 text-slate-500">
          Your account type does not have access to this page.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          Back to your dashboard
        </Link>
      </div>
    </main>
  );
}

export default ForbiddenPage;

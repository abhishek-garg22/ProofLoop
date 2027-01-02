import { Link } from "react-router-dom";

// A titled card with an optional "view all" link.
function DashboardSection({ title, actionLabel, actionTo, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </h2>
        {actionTo && (
          <Link
            to={actionTo}
            className="rounded-md text-sm font-medium text-brand-700 hover:text-brand-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            {actionLabel}
          </Link>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default DashboardSection;

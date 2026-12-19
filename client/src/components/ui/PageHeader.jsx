import { Link } from "react-router-dom";

// The title area at the top of a page: optional back link, title, badges (`meta`),
// subtitle and action buttons. Stacks on phones.
function PageHeader({
  title,
  subtitle,
  meta,
  actions,
  backTo,
  backLabel = "Back",
}) {
  return (
    <header className="mb-6 sm:mb-8">
      {backTo && (
        <Link
          to={backTo}
          className="mb-3 inline-flex items-center gap-1 rounded-md text-sm font-medium text-slate-500 transition hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          {backLabel}
        </Link>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          {meta && (
            <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>
          )}
          {subtitle && (
            <p className="mt-2 max-w-2xl text-slate-500">{subtitle}</p>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}

export default PageHeader;

// Reusable card that shows the result of a health check.
// state: "ok" | "error". Children are the detail lines shown when loaded.
function StatusCard({ title, loading, error, state, children }) {
  const badge =
    state === "ok" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700";

  return (
    <section className="rounded-lg border border-slate-200 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </h2>
        {!loading && !error && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge}`}
          >
            {state === "ok" ? "OK" : "PROBLEM"}
          </span>
        )}
      </div>

      {loading && <p className="mt-2 text-slate-600">Checking...</p>}

      {error && <p className="mt-2 font-medium text-red-600">{error}</p>}

      {!loading && !error && (
        <div className="mt-2 space-y-1 text-sm text-slate-700">{children}</div>
      )}
    </section>
  );
}

export default StatusCard;

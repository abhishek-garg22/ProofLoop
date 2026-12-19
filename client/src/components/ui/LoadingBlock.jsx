import Spinner from "./Spinner";

// An in-page loading indicator (the full-screen one is LoadingScreen).
function LoadingBlock({ label = "Loading...", className = "" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-3 py-16 text-slate-500 ${className}`}
    >
      <Spinner className="h-5 w-5 text-brand-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export default LoadingBlock;

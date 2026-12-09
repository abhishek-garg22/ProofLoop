import Spinner from "./ui/Spinner";

function LoadingScreen() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 p-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-slate-500">
        <Spinner className="h-6 w-6 text-brand-600" />
        <span>Loading...</span>
      </div>
    </main>
  );
}

export default LoadingScreen;

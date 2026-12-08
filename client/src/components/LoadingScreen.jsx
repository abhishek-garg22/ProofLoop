function LoadingScreen() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 p-6"
      role="status"
      aria-live="polite"
    >
      <p className="text-slate-500">Loading...</p>
    </main>
  );
}

export default LoadingScreen;

import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

// Placeholder dashboard: shows who is logged in and offers logout.
// The real dashboard is built in Stage E.
function DashboardPage() {
  const { user, isWorker, logout } = useAuth();
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const areaPath = isWorker ? "/worker" : "/customer";
  const roleLabel = isWorker ? "Service provider" : "Customer";
  const profile = user.workerProfile;

  const handleLogout = async () => {
    setError("");
    setLoggingOut(true);

    try {
      await logout(); // on success the route guard sends the visitor to the login page
    } catch (err) {
      setError(err.message);
      setLoggingOut(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-md">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">
              Placeholder page. The final design arrives in Stage E.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            {roleLabel}
          </span>
        </div>

        <dl className="mt-6 space-y-2 text-sm text-slate-700">
          <div>
            <dt className="font-semibold text-slate-500">Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Email</dt>
            <dd>{user.email}</dd>
          </div>

          {isWorker && profile && (
            <>
              <div>
                <dt className="font-semibold text-slate-500">Profession</dt>
                <dd>{profile.profession}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">City</dt>
                <dd>{profile.city}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Phone</dt>
                <dd>{profile.phone}</dd>
              </div>
              {profile.experienceYears != null && (
                <div>
                  <dt className="font-semibold text-slate-500">Experience</dt>
                  <dd>{profile.experienceYears} years</dd>
                </div>
              )}
            </>
          )}
        </dl>

        {error && (
          <p
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            to={areaPath}
            className="text-sm font-medium text-slate-900 underline"
          >
            Open your {isWorker ? "service provider" : "customer"} area
          </Link>
          <Link
            to="/status"
            className="text-sm font-medium text-slate-900 underline"
          >
            System status
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="ml-auto rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {loggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>
      </div>
    </main>
  );
}

export default DashboardPage;

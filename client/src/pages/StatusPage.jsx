import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getHealth, getDbHealth } from "../services/api";
import StatusCard from "../components/StatusCard";

const initialState = { loading: true, data: null, error: "" };

function StatusPage() {
  const [api, setApi] = useState(initialState);
  const [db, setDb] = useState(initialState);

  useEffect(() => {
    getHealth()
      .then((data) => setApi({ loading: false, data, error: "" }))
      .catch((err) =>
        setApi({
          loading: false,
          data: null,
          error: `API unreachable: ${err.message}`,
        }),
      );

    getDbHealth()
      .then((data) => setDb({ loading: false, data, error: "" }))
      .catch((err) =>
        setDb({
          loading: false,
          data: null,
          error: `Cannot check database: ${err.message}`,
        }),
      );
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-md">
        <h1 className="text-3xl font-bold text-slate-900">ProofLoop</h1>
        <p className="mt-1 text-slate-500">Project foundation is running.</p>

        <div className="mt-6 space-y-4">
          <StatusCard
            title="API server"
            loading={api.loading}
            error={api.error}
            state={api.data?.status === "ok" ? "ok" : "error"}
          >
            <p>Service: {api.data?.service}</p>
            <p>Environment: {api.data?.environment}</p>
            <p>Uptime: {api.data?.uptime}s</p>
          </StatusCard>

          <StatusCard
            title="Database"
            loading={db.loading}
            error={db.error}
            state={db.data?.database?.connected ? "ok" : "error"}
          >
            <p>Status: {db.data?.database?.status}</p>
            <p>Database: {db.data?.database?.database ?? "n/a"}</p>
            {db.data?.database?.pingMs != null && (
              <p>Ping: {db.data.database.pingMs} ms</p>
            )}
          </StatusCard>
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          <Link
            to="/"
            className="font-medium text-brand-700 underline hover:text-brand-600"
          >
            Back to ProofLoop
          </Link>
        </p>
      </div>
    </main>
  );
}

export default StatusPage;

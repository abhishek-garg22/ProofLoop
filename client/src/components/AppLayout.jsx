import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Logo from "./Logo";
import Button from "./ui/Button";
import Alert from "./ui/Alert";

const navLinkClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm font-medium transition ${
    isActive
      ? "bg-brand-50 text-brand-700"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;

function AppLayout() {
  const { user, isWorker, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const areaPath = isWorker ? "/worker" : "/customer";
  const areaLabel = isWorker ? "Provider area" : "Customer area";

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
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link to="/dashboard" aria-label="ProofLoop dashboard">
            <Logo />
          </Link>

          <nav
            aria-label="Main"
            className="order-3 flex w-full gap-1 sm:order-none sm:w-auto"
          >
            <NavLink to="/dashboard" className={navLinkClass}>
              Dashboard
            </NavLink>
            <NavLink to={areaPath} className={navLinkClass}>
              {areaLabel}
            </NavLink>
            <NavLink to="/status" className={navLinkClass}>
              Status
            </NavLink>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">
                {isWorker ? "Service provider" : "Customer"}
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={handleLogout}
              loading={loggingOut}
            >
              Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {error && (
          <Alert variant="error" className="mb-6">
            {error}
          </Alert>
        )}
        <Outlet />
      </main>
    </div>
  );
}

export default AppLayout;

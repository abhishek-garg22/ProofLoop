import { useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Logo from "./Logo";
import Button from "./ui/Button";
import Alert from "./ui/Alert";

const linkClass = (active) =>
  `whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
    active
      ? "bg-brand-50 text-brand-700"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;

// The header links for each role. `active` is decided here so that, for example,
// "My jobs" stays highlighted on a job's detail page but not on "Post a job".
function getNavItems(isWorker, pathname) {
  if (isWorker) {
    return [
      {
        to: "/dashboard",
        label: "Dashboard",
        active: pathname === "/dashboard",
      },
      {
        to: "/worker/jobs",
        label: "Find jobs",
        active: pathname === "/worker" || pathname.startsWith("/worker/jobs"),
      },
      {
        to: "/worker/applications",
        label: "Applications",
        active: pathname.startsWith("/worker/applications"),
      },
      {
        to: "/worker/invitations",
        label: "Invitations",
        active: pathname.startsWith("/worker/invitations"),
      },
      {
        to: "/worker/projects",
        label: "Projects",
        active: pathname.startsWith("/worker/projects"),
      },
      { to: "/status", label: "Status", active: pathname === "/status" },
    ];
  }

  return [
    { to: "/dashboard", label: "Dashboard", active: pathname === "/dashboard" },
    {
      to: "/customer/jobs",
      label: "My jobs",
      active:
        pathname.startsWith("/customer/jobs") &&
        pathname !== "/customer/jobs/new",
    },
    {
      to: "/customer/jobs/new",
      label: "Post a job",
      active: pathname === "/customer/jobs/new",
    },
    { to: "/status", label: "Status", active: pathname === "/status" },
  ];
}

function AppLayout() {
  const { user, isWorker, logout } = useAuth();
  const { pathname } = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const navItems = getNavItems(isWorker, pathname);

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
            className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto"
          >
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                aria-current={item.active ? "page" : undefined}
                className={linkClass(item.active)}
              >
                {item.label}
              </Link>
            ))}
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

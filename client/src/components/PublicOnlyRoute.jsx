import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import LoadingScreen from "./LoadingScreen";

// Wraps pages for visitors who are NOT logged in (login, register).
// A logged-in user is sent on to the page they originally wanted, or the dashboard.
// This also handles the redirect right after a successful login or registration.
function PublicOnlyRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <LoadingScreen />;
  }

  if (status === "authenticated") {
    const from = location.state?.from;
    const destination = from
      ? `${from.pathname}${from.search}${from.hash}`
      : "/dashboard";

    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}

export default PublicOnlyRoute;

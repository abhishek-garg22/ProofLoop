import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import LoadingScreen from "./LoadingScreen";
import ForbiddenPage from "../pages/ForbiddenPage";

// Wraps pages that need a logged-in user. Optionally limits them to some roles:
//   <ProtectedRoute />                              any logged-in user
//   <ProtectedRoute allowedRoles={["worker"]} />    service providers only
//
// This only decides what the screen SHOWS. The real enforcement happens on the
// server, which rejects wrong-role requests no matter what the frontend does.
function ProtectedRoute({ allowedRoles }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <LoadingScreen />;
  }

  if (status !== "authenticated") {
    // Remember where the visitor wanted to go, so login can send them back there.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <ForbiddenPage />;
  }

  return <Outlet />;
}

export default ProtectedRoute;

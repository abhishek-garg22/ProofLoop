import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import LoadingScreen from "./components/LoadingScreen";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicOnlyRoute from "./components/PublicOnlyRoute";
import AppLayout from "./components/AppLayout";
import StatusPage from "./pages/StatusPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import NotFoundPage from "./pages/NotFoundPage";
import MyJobsPage from "./pages/customer/MyJobsPage";
import NewJobPage from "./pages/customer/NewJobPage";
import CustomerJobPage from "./pages/customer/CustomerJobPage";
import EditJobPage from "./pages/customer/EditJobPage";
import InviteWorkersPage from "./pages/customer/InviteWorkersPage";
import BrowseJobsPage from "./pages/worker/BrowseJobsPage";
import WorkerJobPage from "./pages/worker/WorkerJobPage";
import MyApplicationsPage from "./pages/worker/MyApplicationsPage";
import InvitationsPage from "./pages/worker/InvitationsPage";
import MyProjectsPage from "./pages/worker/MyProjectsPage";

// A style reference for the shared components. It only exists while developing
// (import.meta.env.DEV is false in production builds, so the page is left out).
const ComponentsPage = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/ComponentsPage"))
  : null;

// "/" sends logged-in users to the dashboard and everyone else to the login page.
function HomeRedirect() {
  const { status } = useAuth();

  if (status === "loading") {
    return <LoadingScreen />;
  }

  return (
    <Navigate
      to={status === "authenticated" ? "/dashboard" : "/login"}
      replace
    />
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/status" element={<StatusPage />} />

      {ComponentsPage && (
        <Route
          path="/dev/components"
          element={
            <Suspense fallback={<LoadingScreen />}>
              <ComponentsPage />
            </Suspense>
          }
        />
      )}

      {/* Only for visitors who are not logged in */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Logged-in pages, inside the app layout (header, navigation, logout) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />

          {/* Customers (the server enforces roles too) */}
          <Route element={<ProtectedRoute allowedRoles={["customer"]} />}>
            <Route
              path="/customer"
              element={<Navigate to="/customer/jobs" replace />}
            />
            <Route path="/customer/jobs" element={<MyJobsPage />} />
            <Route path="/customer/jobs/new" element={<NewJobPage />} />
            <Route path="/customer/jobs/:id" element={<CustomerJobPage />} />
            <Route path="/customer/jobs/:id/edit" element={<EditJobPage />} />
            <Route
              path="/customer/jobs/:id/invite"
              element={<InviteWorkersPage />}
            />
          </Route>

          {/* Service providers */}
          <Route element={<ProtectedRoute allowedRoles={["worker"]} />}>
            <Route
              path="/worker"
              element={<Navigate to="/worker/jobs" replace />}
            />
            <Route path="/worker/jobs" element={<BrowseJobsPage />} />
            <Route path="/worker/jobs/:id" element={<WorkerJobPage />} />
            <Route
              path="/worker/applications"
              element={<MyApplicationsPage />}
            />
            <Route path="/worker/invitations" element={<InvitationsPage />} />
            <Route path="/worker/projects" element={<MyProjectsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;

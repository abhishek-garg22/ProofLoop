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
import RoleAreaPage from "./pages/RoleAreaPage";
import NotFoundPage from "./pages/NotFoundPage";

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

      {/* Only for visitors who are not logged in */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Logged-in pages, inside the app layout (header, navigation, logout) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />

          {/* Role-specific areas (the server enforces roles too) */}
          <Route element={<ProtectedRoute allowedRoles={["customer"]} />}>
            <Route
              path="/customer"
              element={<RoleAreaPage role="customer" />}
            />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={["worker"]} />}>
            <Route path="/worker" element={<RoleAreaPage role="worker" />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;

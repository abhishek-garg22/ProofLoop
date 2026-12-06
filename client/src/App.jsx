import { Routes, Route, Navigate } from "react-router-dom";
import StatusPage from "./pages/StatusPage";
import NotFoundPage from "./pages/NotFoundPage";

function App() {
  return (
    <Routes>
      {/* Until the login pages exist (next set), the home page sends visitors to the status page. */}
      <Route path="/" element={<Navigate to="/status" replace />} />
      <Route path="/status" element={<StatusPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;

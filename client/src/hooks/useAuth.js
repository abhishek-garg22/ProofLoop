import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

// Gives any component access to the logged-in user and the login/logout actions.
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }

  return context;
}

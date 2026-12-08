import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./AuthContext";
import {
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  registerCustomer as registerCustomerRequest,
  registerWorker as registerWorkerRequest,
  setUnauthorizedHandler,
} from "../services/api";

// status: "loading"       -> we are still asking the server who is logged in
//         "authenticated" -> a user is logged in
//         "anonymous"     -> nobody is logged in
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");
  const [notice, setNotice] = useState(""); // message shown on the login page, e.g. "session expired"

  const startSession = useCallback((loggedInUser) => {
    setUser(loggedInUser);
    setStatus("authenticated");
    setNotice("");
  }, []);

  const endSession = useCallback((message = "") => {
    setUser(null);
    setStatus("anonymous");
    setNotice(message);
  }, []);

  // Restore the session after a page load or refresh. The browser sends the httpOnly
  // cookie automatically; a 401 simply means "nobody is logged in".
  useEffect(() => {
    let cancelled = false;

    getCurrentUser()
      .then((currentUser) => {
        if (!cancelled) startSession(currentUser);
      })
      .catch((err) => {
        if (cancelled) return;
        endSession(
          err.status === 401
            ? ""
            : "We could not load your session right now. Please try again in a moment.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [startSession, endSession]);

  // If any normal request later answers 401, the session has ended on the server.
  useEffect(() => {
    setUnauthorizedHandler(() =>
      endSession("Your session has expired. Please log in again."),
    );
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  const login = useCallback(
    async (credentials) => {
      const { user: loggedInUser } = await loginRequest(credentials);
      startSession(loggedInUser);
      return loggedInUser;
    },
    [startSession],
  );

  const registerCustomer = useCallback(
    async (fields) => {
      const { user: newUser } = await registerCustomerRequest(fields);
      startSession(newUser);
      return newUser;
    },
    [startSession],
  );

  const registerWorker = useCallback(
    async (fields) => {
      const { user: newUser } = await registerWorkerRequest(fields);
      startSession(newUser);
      return newUser;
    },
    [startSession],
  );

  // The local session only ends once the server confirmed the logout. If the request
  // fails, the error is passed on so the screen can tell the user to try again.
  const logout = useCallback(async () => {
    await logoutRequest();
    endSession();
  }, [endSession]);

  const clearNotice = useCallback(() => setNotice(""), []);

  const value = useMemo(
    () => ({
      user,
      status,
      isLoading: status === "loading",
      isAuthenticated: status === "authenticated",
      role: user?.role ?? null,
      isCustomer: user?.role === "customer",
      isWorker: user?.role === "worker",
      notice,
      login,
      registerCustomer,
      registerWorker,
      logout,
      clearNotice,
    }),
    [
      user,
      status,
      notice,
      login,
      registerCustomer,
      registerWorker,
      logout,
      clearNotice,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

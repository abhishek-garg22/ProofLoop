import { createContext } from "react";

// The shared "who is logged in" object. Use it through the useAuth() hook.
export const AuthContext = createContext(null);

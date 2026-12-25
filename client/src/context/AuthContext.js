import { createContext, useContext } from "react";
import { ROLE_INFO } from "../config/roles.js";

export const AuthContext = createContext(null);

// const { user, login, logout, ... } = useAuth();
export const useAuth = () => useContext(AuthContext);

// Where each role lands after logging in
export const homeForRole = (role) => ROLE_INFO[role]?.home || "/profile";

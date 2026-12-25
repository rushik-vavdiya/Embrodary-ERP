import { useEffect, useState } from "react";
import { AuthContext } from "./AuthContext.js";
import { refreshSession, setAccessToken, setAuthHandlers } from "../api/client.js";
import * as authApi from "../api/auth.api.js";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true until we know if a session exists

  useEffect(() => {
    setAuthHandlers({ sessionEnd: () => setUser(null), userChange: setUser });

    // On page load: if the refresh cookie is still valid, log in silently
    refreshSession()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Called after login and after email verification
  const startSession = ({ user, accessToken }) => {
    setAccessToken(accessToken);
    setUser(user);
    return user;
  };

  const value = {
    user,
    loading,
    login: async (email, password) => startSession(await authApi.loginUser({ email, password })),
    verifyEmail: async (email, otp) => startSession(await authApi.verifyEmail({ email, otp })),
    logout: async () => {
      await authApi.logoutUser().catch(() => {});
      setAccessToken(null);
      setUser(null);
    },
    logoutAll: async () => {
      await authApi.logoutAllDevices();
      setAccessToken(null);
      setUser(null);
    },
    // After a password change the server sends a fresh access token
    updateSession: ({ user: nextUser, accessToken }) => {
      if (accessToken) setAccessToken(accessToken);
      if (nextUser) setUser(nextUser);
    },
    clearSession: () => {
      setAccessToken(null);
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

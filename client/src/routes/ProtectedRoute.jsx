import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth, homeForRole } from "../context/AuthContext.js";
import { useErp } from "../context/BusinessProvider.jsx";
import { PageLoader } from "../components/Spinner.jsx";
import { Empty } from "../components/ui/index.jsx";

// Logged-in users only, optionally with one of these roles.
// Logged-out visitors get the login popup and come back to the same address afterwards.
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth(), location = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/?auth=login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />;
  return <Outlet />;
}
// <Allow module="orders">: the server checks too; this only gives a clear message
export function Allow({ module, action = "view", children }) {
  const { can } = useErp();
  return can(module, action) ? children : <Empty title="You do not have access to this page" text="Ask the owner if you need it. They can change what each role may do." />;
}

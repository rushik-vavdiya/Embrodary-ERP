import { useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

// The auth popup is controlled by the address: /any-page?auth=login
// so it can be linked to, and the browser Back button closes it.
export const AUTH_VIEWS = ["login", "register", "verify", "forgot", "reset"];

export default function useAuthModal() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const current = params.get("auth");
  const view = AUTH_VIEWS.includes(current) ? current : null;

  // openAuth("login") or openAuth("verify", { email })
  const openAuth = useCallback(
    (next, state = {}) => {
      const search = new URLSearchParams(location.search);
      search.set("auth", next);
      navigate(
        { pathname: location.pathname, search: `?${search}` },
        // Switching between views replaces history, so Back closes the popup
        { replace: Boolean(view), state: { from: location.state?.from, ...state } }
      );
    },
    [location, navigate, view]
  );

  const closeAuth = useCallback(() => {
    const search = new URLSearchParams(location.search);
    search.delete("auth");
    const query = search.toString();
    navigate({ pathname: location.pathname, search: query ? `?${query}` : "" }, { replace: true });
  }, [location, navigate]);

  return { view, openAuth, closeAuth, authState: location.state || {} };
}

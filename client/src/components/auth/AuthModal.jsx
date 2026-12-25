import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "../Modal.jsx";
import LoginForm from "./LoginForm.jsx";
import RegisterForm from "./RegisterForm.jsx";
import VerifyEmailForm from "./VerifyEmailForm.jsx";
import ForgotPasswordForm from "./ForgotPasswordForm.jsx";
import ResetPasswordForm from "./ResetPasswordForm.jsx";
import useAuthModal from "../../hooks/useAuthModal.js";
import { useAuth } from "../../context/AuthContext.js";
import { landing } from "../../lib/view.js";

// The one popup for every auth step. Open it from anywhere:
//   const { openAuth } = useAuthModal();  openAuth("login")  /  openAuth("register")
export default function AuthModal() {
  const { user, loading } = useAuth();
  const { view, openAuth, closeAuth, authState } = useAuthModal();
  const navigate = useNavigate();
  const from = authState.from;

  // Logged in while the popup is open (just logged in / verified, or opened an old link):
  // go to the page they wanted, or their home page. This also closes the popup.
  useEffect(() => {
    if (!loading && user && view) navigate(from || landing(user.role), { replace: true });
  }, [loading, user, view, from, navigate]);

  if (!view || loading || user) return null;

  const titleId = `auth-title-${view}`;
  const props = { titleId, go: openAuth, email: authState.email };

  // Reset needs the email from the "forgot" step; without it, start there
  const current = view === "reset" && !authState.email ? "forgot" : view;

  return (
    <Modal open onClose={closeAuth} labelledBy={titleId} width={current === "register" ? "max-w-[480px]" : "max-w-[420px]"}>
      {current === "login" && <LoginForm {...props} />}
      {current === "register" && <RegisterForm {...props} />}
      {current === "verify" && <VerifyEmailForm {...props} codeSent={authState.codeSent} />}
      {current === "forgot" && <ForgotPasswordForm {...props} />}
      {current === "reset" && <ResetPasswordForm {...props} />}
    </Modal>
  );
}

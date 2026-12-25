import { Outlet } from "react-router-dom";
import AuthModal from "../components/auth/AuthModal.jsx";

export default function PublicLayout() {
  return <><Outlet /><AuthModal /></>;
}

import { Link } from "react-router-dom";
import { t } from "../lib/i18n.js";

export default function NotFound() {
  return <div className="mx-auto max-w-md px-5 py-24 text-center"><h1 className="text-2xl font-semibold tracking-tight">{t("This page does not exist")}</h1><p className="mt-2 text-sm text-stone-600">{t("The link may be old, or the address has a typing mistake.")}</p><Link to="/" className="link mt-5 inline-block">{t("Back to home")}</Link></div>;
}

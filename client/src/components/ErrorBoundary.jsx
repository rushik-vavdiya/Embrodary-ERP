import { Component } from "react";
import { t } from "../lib/i18n.js";
import Button from "./Button.jsx";

// One broken screen must not take the whole app down
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div role="alert" className="mx-auto max-w-md py-20 text-center"><p className="font-semibold">{t("This screen could not be shown")}</p><p className="mt-2 text-sm text-stone-500">{t("Your saved data is safe. Reload the page to go on.")}</p><Button className="mt-4" onClick={() => window.location.reload()}>{t("Reload")}</Button></div>;
  }
}

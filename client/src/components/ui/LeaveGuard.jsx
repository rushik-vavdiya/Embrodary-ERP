import { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { confirm } from "./Confirm.jsx";
import { hasUnsaved } from "../../lib/unsaved.js";

export const askDiscard = async () => !hasUnsaved() || confirm({ title: "Discard your changes?", text: "What you typed here will be lost.", action: "Discard" });

// Asks before unsaved changes are lost: Back button, menu links, refresh and closing the tab
export default function LeaveGuard() {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => hasUnsaved() && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state === "blocked") askDiscard().then((yes) => (yes ? blocker.proceed() : blocker.reset()));
  }, [blocker.state]);
  useEffect(() => {
    const warn = (e) => { if (hasUnsaved()) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  return null;
}

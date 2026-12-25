import { Link } from "react-router-dom";
import { APP_NAME } from "../config/app.js";

// Wordmark in the display serif. Swap for an <img> when you have a real logo.
export default function Logo({ className = "" }) {
  return (
    <Link
      to="/"
      className={`font-display text-[26px] leading-none tracking-tight text-stone-900 ${className}`}
    >
      {APP_NAME}
    </Link>
  );
}

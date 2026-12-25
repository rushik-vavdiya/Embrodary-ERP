import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { t } from "../lib/i18n.js";

const tr = (v) => (typeof v === "string" ? t(v) : v);

// Text input with label, hint and error message.
// `right` puts something inside the input on the right (e.g. the show-password button).
export default function Input({ label, error, hint, right, labelAside, className = "", ...props }) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor={id} className="text-[13px] font-medium text-stone-700">
            {tr(label)}
          </label>
          {labelAside}
        </div>
      )}
      <div className="relative">
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={`block h-10 w-full rounded-md border bg-white px-3 text-sm text-stone-900 outline-none
            transition placeholder:text-stone-400 focus:ring-[3px] disabled:bg-stone-100 disabled:text-stone-500
            ${right ? "pr-10" : ""}
            ${
              error
                ? "border-red-600 focus:ring-red-600/15"
                : "border-stone-300 hover:border-stone-400 focus:border-teal-700 focus:ring-teal-700/15"
            }`}
          {...props}
        />
        {right && <div className="absolute inset-y-0 right-0 flex items-center pr-2">{right}</div>}
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1.5 text-xs ${error ? "text-red-700" : "text-stone-500"}`}>
          {tr(error || hint)}
        </p>
      )}
    </div>
  );
}

// Password input with a show / hide button
export function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <Input
      type={show ? "text" : "password"}
      right={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="rounded p-1.5 text-stone-400 transition hover:text-stone-700"
          aria-label={t(show ? "Hide password" : "Show password")}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
      {...props}
    />
  );
}

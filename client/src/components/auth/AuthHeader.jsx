import { t } from "../../lib/i18n.js";

// Title + subtitle at the top of each form in the auth popup
export default function AuthHeader({ id, title, subtitle }) {
  return (
    <header className="mb-7 pr-6">
      <h2 id={id} className="font-display text-2xl leading-tight font-semibold tracking-tight text-stone-900">
        {t(title)}
      </h2>
      {subtitle && <p className="mt-2.5 text-sm leading-relaxed text-stone-500">{typeof subtitle === "string" ? t(subtitle) : subtitle}</p>}
    </header>
  );
}

// "New here? Create an account" line under a form
export function SwitchLine({ text, action, onClick }) {
  return (
    <p className="mt-6 text-center text-sm text-stone-500">
      {t(text)}{" "}
      <button
        type="button"
        onClick={onClick}
        className="font-medium text-stone-900 underline decoration-stone-300 underline-offset-4 transition hover:decoration-stone-900"
      >
        {t(action)}
      </button>
    </p>
  );
}

// Small "or resend in 42s" control used by the code forms
export function ResendLine({ wait, sending, onResend, label = "Didn't get it?" }) {
  return (
    <p className="mt-5 text-center text-sm text-stone-500">
      {t(label)}{" "}
      {wait > 0 ? (
        <span className="tabular-nums text-stone-400">{t("Resend in {{count}} s", { count: wait })}</span>
      ) : (
        <button
          type="button"
          onClick={onResend}
          disabled={sending}
          className="font-medium text-stone-900 underline decoration-stone-300 underline-offset-4 transition hover:decoration-stone-900 disabled:opacity-50"
        >
          {t(sending ? "Sending…" : "Send a new code")}
        </button>
      )}
    </p>
  );
}

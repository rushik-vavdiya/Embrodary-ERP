import { useRef } from "react";
import { t } from "../lib/i18n.js";

// Six boxes for a 6-digit code. Supports typing, backspace and pasting.
export default function OtpInput({ value, onChange, length = 6, error }) {
  const inputs = useRef([]);
  // Latest value, updated right away. Fast typing (or autofill) can fire the
  // next key before React re-renders, so we must not read an old value.
  const latest = useRef(value);
  latest.current = value;

  const toDigits = (text) => text.padEnd(length, " ").slice(0, length).split("");
  const digits = toDigits(value);

  const update = (index, char) => {
    const next = toDigits(latest.current);
    next[index] = char || " ";
    latest.current = next.join("").replace(/\s+$/, "");
    onChange(latest.current);
  };

  const handleChange = (index, e) => {
    const old = toDigits(latest.current)[index].trim();
    let typed = e.target.value.replace(/\D/g, "");
    if (old && typed.length > 1) typed = typed.replace(old, ""); // keep only the new digits
    if (!typed) return;

    // One digit: fill this box. Several (autofill / paste into a box): fill the next boxes too.
    const next = toDigits(latest.current);
    typed
      .slice(0, length - index)
      .split("")
      .forEach((char, i) => (next[index + i] = char));
    latest.current = next.join("").replace(/\s+$/, "");
    onChange(latest.current);

    const focusIndex = Math.min(index + typed.length, length - 1);
    inputs.current[focusIndex]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (toDigits(latest.current)[index].trim()) update(index, "");
      else if (index > 0) {
        update(index - 1, "");
        inputs.current[index - 1]?.focus();
      }
    }
    if (e.key === "ArrowLeft" && index > 0) inputs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < length - 1) inputs.current[index + 1]?.focus();
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    latest.current = pasted;
    onChange(pasted);
    inputs.current[Math.min(pasted.length, length - 1)]?.focus();
  };

  return (
    <div>
      <div className="grid grid-cols-6 gap-2" onPaste={handlePaste}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => (inputs.current[index] = el)}
            value={digit.trim()}
            onChange={(e) => handleChange(index, e)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onFocus={(e) => e.target.select()}
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`${t("Digit")} ${index + 1}`}
            className={`h-12 w-full rounded-md border bg-white text-center text-lg font-medium text-stone-900
              tabular-nums outline-none transition focus:ring-[3px]
              ${
                error
                  ? "border-red-600 focus:ring-red-600/15"
                  : "border-stone-300 hover:border-stone-400 focus:border-stone-900 focus:ring-stone-900/10"
              }`}
          />
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-700">{t(error)}</p>}
    </div>
  );
}

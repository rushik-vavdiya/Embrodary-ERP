// Money is integer paise everywhere. INR uses Indian grouping (12,34,567.00).
export const formatMoney = (paise, { currency = "INR", decimals = 2 } = {}) =>
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", { style: "currency", currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format((paise || 0) / 100);
export const formatNumber = (n, digits = 2) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(n || 0);
const LOCALES = { en: "en-IN", gu: "gu-IN-u-nu-latn", hi: "hi-IN-u-nu-latn" };
export const formatDate = (value, { lang = "en", timeZone = "Asia/Kolkata", time = false } = {}) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(+d) ? "" : new Intl.DateTimeFormat(LOCALES[lang] || "en-IN", { timeZone, day: "2-digit", month: "short", year: "numeric", ...(time && { hour: "2-digit", minute: "2-digit" }) }).format(d);
};
// Calendar day (YYYY-MM-DD) in the business time zone
export const dayKey = (value = new Date(), timeZone = "Asia/Kolkata") =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
// UTC instant of local midnight for a calendar day
export const zonedStart = (day, timeZone = "Asia/Kolkata") => {
  const utc = new Date(`${day}T00:00:00Z`);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(utc).map((p) => [p.type, p.value]));
  const local = Date.UTC(+parts.year, parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return new Date(2 * +utc - local);
};
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const financialYear = (day, startMonth = 4) => {
  const [y, m] = day.split("-").map(Number);
  const from = m >= startMonth ? y : y - 1;
  return startMonth === 1 ? String(from) : `${String(from).slice(2)}-${String(from + 1).slice(2)}`;
};
const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
export const amountInWords = (paise) => {
  const two = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim());
  const words = (n) => {
    const out = [];
    for (const [v, w] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [100, "Hundred"]]) if (n >= v) { const q = Math.floor(n / v); out.push(`${q > 99 ? words(q) : two(q)} ${w}`); n %= v; }
    if (n) out.push(two(n));
    return out.join(" ");
  };
  const r = Math.floor(Math.abs(paise) / 100), p = Math.abs(paise) % 100;
  return `Rupees ${words(r) || "Zero"}${p ? ` and ${two(p)} Paise` : ""} Only`;
};
// Date and time boxes work in the business's time zone, whatever the computer is set to
export const toLocalInput = (date, tz) => { const day = dayKey(new Date(date), tz), m = Math.floor((new Date(date) - zonedStart(day, tz)) / 60000); return `${day}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
export const fromLocalInput = (text, tz) => { const [day, time = "00:00"] = text.split("T"), [h, m] = time.split(":").map(Number); return new Date(+zonedStart(day, tz) + (h * 60 + m) * 60000); };

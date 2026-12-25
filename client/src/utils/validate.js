// Same rules as the server, so users see mistakes before submitting
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const isPhone = (v) => /^\+?[1-9]\d{9,14}$/.test(v.replace(/[\s()-]/g, ""));

export const passwordError = (v) => {
  if (v.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Za-z]/.test(v)) return "Password must contain a letter";
  if (!/[0-9]/.test(v)) return "Password must contain a number";
  return "";
};

// 0–4, used by the strength bar
export const passwordScore = (v) => {
  let score = 0;
  if (v.length >= 8) score++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
  if (/[0-9]/.test(v)) score++;
  if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) score++;
  return score;
};

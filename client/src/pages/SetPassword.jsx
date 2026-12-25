import { useState } from "react";
import toast from "react-hot-toast";
import { PasswordInput } from "../components/Input.jsx";
import PasswordStrength from "../components/PasswordStrength.jsx";
import Button from "../components/Button.jsx";
import { changePassword } from "../api/auth.api.js";
import { useAuth } from "../context/AuthContext.js";
import { getErrorMessage, getFieldErrors } from "../utils/errors.js";
import { passwordError } from "../utils/validate.js";
import { t } from "../lib/i18n.js";

// First login with a password someone else chose: the person must pick their own
export default function SetPassword() {
  const { user, updateSession, logout } = useAuth(), [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" }), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false);
  const field = (name) => ({ value: form[name], error: errors[name], onChange: (e) => { setForm({ ...form, [name]: e.target.value }); setErrors({}); } });
  const submit = async (e) => {
    e.preventDefault();
    const next = {}, weak = passwordError(form.newPassword);
    if (!form.currentPassword) next.currentPassword = "Enter your current password";
    if (weak) next.newPassword = weak;
    if (form.confirm !== form.newPassword) next.confirm = "Passwords don't match";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try { updateSession(await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword })); toast.success(t("Password saved")); } catch (err) { setErrors(getFieldErrors(err)); toast.error(getErrorMessage(err)); setBusy(false); }
  };
  return (
    <main className="mx-auto max-w-sm px-5 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">{t("Choose your own password")}</h1>
      <p className="mt-2 text-sm text-stone-600">{t("Welcome, {{name}}. Your account was made with a temporary password. Change it to start.", { name: user.name })}</p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <PasswordInput label="Temporary password" autoComplete="current-password" {...field("currentPassword")} />
        <div><PasswordInput label="New password" autoComplete="new-password" {...field("newPassword")} /><PasswordStrength password={form.newPassword} /></div>
        <PasswordInput label="Confirm new password" autoComplete="new-password" {...field("confirm")} />
        <Button type="submit" size="lg" loading={busy} className="w-full">{t("Save and continue")}</Button>
      </form>
      <button className="mt-5 text-sm text-stone-500 hover:underline" onClick={logout}>{t("Log out")}</button>
    </main>
  );
}

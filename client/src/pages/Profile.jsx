import { useEffect, useRef, useState } from "react";
import { useUnsaved } from "../lib/unsaved.js";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, Monitor, Smartphone } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.js";
import * as authApi from "../api/auth.api.js";
import Input, { PasswordInput } from "../components/Input.jsx";
import Button from "../components/Button.jsx";
import Avatar from "../components/Avatar.jsx";
import RoleBadge from "../components/RoleBadge.jsx";
import Modal from "../components/Modal.jsx";
import PasswordStrength from "../components/PasswordStrength.jsx";
import Spinner from "../components/Spinner.jsx";
import { imageError, IMAGE_TYPES } from "../components/AvatarPicker.jsx";
import { ROLES } from "../config/roles.js";
import { getErrorMessage, getFieldErrors } from "../utils/errors.js";
import { isPhone, passwordError } from "../utils/validate.js";
import { lang, t, LANGUAGE_NAMES, default as i18n } from "../lib/i18n.js";
import { formatDate as showDate } from "../../../shared/format.js";

const sections = [
  { id: "details", label: "Profile" },
  { id: "security", label: "Password" },
  { id: "devices", label: "Devices" },
  { id: "account", label: "Account" },
];

const formatDate = (v, time) => (v ? showDate(v, { lang: lang(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, time }) : "–");

export default function Profile() {
  const [params, setParams] = useSearchParams();
  const active = sections.some((s) => s.id === params.get("tab")) ? params.get("tab") : "details";

  return (
    <div className="mx-auto max-w-5xl">
      <ProfileHeader />

      <div className="mt-12 grid gap-10 md:grid-cols-[180px_1fr] md:gap-14">
        {/* Section menu: a row of tabs on phones, a side list on wider screens */}
        <nav aria-label="Profile sections" className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5 md:sticky md:top-4 md:mx-0 md:self-start md:overflow-visible md:px-0">
          <ul className="flex gap-1 border-b border-stone-200 md:flex-col md:border-b-0">
            {sections.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => setParams(s.id === "details" ? {} : { tab: s.id }, { replace: true })}
                  aria-current={active === s.id ? "page" : undefined}
                  className={`-mb-px w-full border-b-2 px-3 py-2.5 text-left text-sm whitespace-nowrap transition md:mb-0 md:rounded-md md:border-b-0 md:py-2 ${
                    active === s.id
                      ? "border-stone-900 font-medium text-stone-900 md:bg-stone-200/60"
                      : "border-transparent text-stone-500 hover:text-stone-900 md:hover:bg-stone-100"
                  }`}
                >
                  {t(s.label)}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          {active === "details" && <DetailsSection />}
          {active === "security" && <PasswordSection />}
          {active === "devices" && <DevicesSection />}
          {active === "account" && <AccountSection />}
        </div>
      </div>
    </div>
  );
}

// ---------------- Header: photo, name, quick facts ----------------
function ProfileHeader() {
  const { user, updateSession } = useAuth();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const run = async (request) => {
    setBusy(true);
    try {
      const result = await request();
      updateSession(result);
      toast.success(result.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const upload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const error = imageError(file);
    if (error) return toast.error(t(error));
    const body = new FormData();
    body.append("avatar", file);
    run(() => authApi.updateAvatar(body));
  };

  return (
    <header className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-center gap-5 sm:gap-6">
        <div className="group relative shrink-0">
          <Avatar user={user} size="xl" className="ring-4 ring-white" />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="absolute inset-0 flex items-center justify-center rounded-full bg-stone-950/55 text-xs font-medium text-white opacity-0
              transition group-hover:opacity-100 focus-visible:opacity-100"
            aria-label={t("Change photo")}
          >
            {t("Change")}
          </button>
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/70 text-stone-700">
              <Spinner />
            </span>
          )}
          <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(",")} className="hidden" onChange={upload} />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <RoleBadge role={user.role} />
            {user.isEmailVerified && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                <BadgeCheck className="size-3.5" /> {t("Verified")}
              </span>
            )}
          </div>
          <h1 className="mt-2 truncate font-display text-2xl leading-tight font-semibold tracking-tight text-stone-900">
            {user.name}
          </h1>
          <p className="mt-2 truncate text-sm text-stone-500">{user.email}</p>
          <div className="mt-3 flex gap-4 text-[13px]">
            <button
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="text-stone-700 underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900"
            >
              {t(user.avatar?.url ? "Change photo" : "Add a photo")}
            </button>
            {user.avatar?.url && (
              <button
                onClick={() => run(authApi.removeAvatar)}
                disabled={busy}
                className="text-stone-500 underline decoration-stone-300 underline-offset-4 hover:text-red-700 hover:decoration-red-700"
              >
                {t("Remove")}
              </button>
            )}
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-10 gap-y-1 text-sm sm:text-right">
        <dt className="text-xs text-stone-500">{t("Member since")}</dt>
        <dt className="text-xs text-stone-500">{t("Last login")}</dt>
        <dd className="text-stone-800">{formatDate(user.createdAt)}</dd>
        <dd className="text-stone-800">{formatDate(user.lastLoginAt)}</dd>
      </dl>
    </header>
  );
}

// ---------------- Shared section layout ----------------
function Section({ title, description, children, footer, tone }) {
  return (
    <section
      className={`overflow-hidden rounded-lg border bg-white ${tone === "danger" ? "border-red-200" : "border-stone-200"}`}
    >
      <div className="px-6 pt-6 sm:px-8 sm:pt-7">
        <h2 className="text-[15px] font-semibold text-stone-900">{t(title)}</h2>
        {description && <p className="mt-1 max-w-lg text-sm text-stone-500">{t(description)}</p>}
      </div>
      <div className="px-6 py-6 sm:px-8">{children}</div>
      {footer && (
        <div
          className={`flex items-center justify-between gap-4 border-t px-6 py-3.5 sm:px-8 ${
            tone === "danger" ? "border-red-100 bg-red-50/50" : "border-stone-100 bg-stone-50/70"
          }`}
        >
          {footer}
        </div>
      )}
    </section>
  );
}

// ---------------- Name and phone ----------------
function DetailsSection() {
  const { user, updateSession } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const changed = form.name.trim() !== user.name || form.phone.trim() !== user.phone;
  useUnsaved(changed);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2) next.name = "Name must be at least 2 characters";
    if (!isPhone(form.phone)) next.phone = "Include the country code, e.g. +91";
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const result = await authApi.updateProfile({ name: form.name.trim(), phone: form.phone.trim() });
      updateSession(result);
      toast.success(result.message);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Section
        title="Personal details"
        description="Your name and phone number. Your email is your login and can't be changed."
        footer={
          <>
            <p className="text-xs text-stone-500">{t(changed ? "You have unsaved changes." : "All changes saved.")}</p>
            {changed && <Button type="submit" size="sm" loading={loading}>{t("Save")}</Button>}
          </>
        }
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Full name" name="name" autoComplete="name" value={form.name} onChange={change} error={errors.name} />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={change}
            error={errors.phone}
          />
          <label className="block text-[13px] font-medium text-stone-700">{t("Language")}<select className="control mt-1.5" value={i18n.language} onChange={(e) => { i18n.changeLanguage(e.target.value); authApi.updateProfile({ language: e.target.value }).then(updateSession).catch(() => {}); }}>{Object.entries(LANGUAGE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <Input
            label="Email"
            value={user.email}
            disabled
            labelAside={
              user.isEmailVerified && <span className="text-xs text-emerald-700">{t("Verified")}</span>
            }
          />
        </div>
      </Section>
    </form>
  );
}

// ---------------- Change password ----------------
function PasswordSection() {
  const { updateSession } = useAuth();
  const empty = { currentPassword: "", newPassword: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const typed = Object.values(form).some(Boolean);
  useUnsaved(typed);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.currentPassword) next.currentPassword = "Enter your current password";
    const pwError = passwordError(form.newPassword);
    if (pwError) next.newPassword = pwError;
    if (form.confirm !== form.newPassword) next.confirm = "Passwords don't match";
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const result = await authApi.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      updateSession(result);
      setForm(empty);
      toast.success(result.message);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Section
        title="Password"
        description="Use at least 8 characters with a letter and a number. Changing it logs out your other devices."
        footer={
          <>
            <p className="text-xs text-stone-500">{t("Forgot it? Log out and use “Forgot password”.")}</p>
            {typed && <Button type="submit" size="sm" loading={loading}>{t("Update password")}</Button>}
          </>
        }
      >
        <div className="max-w-sm space-y-5">
          <PasswordInput
            label="Current password"
            name="currentPassword"
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={change}
            error={errors.currentPassword}
          />
          <div>
            <PasswordInput
              label="New password"
              name="newPassword"
              autoComplete="new-password"
              value={form.newPassword}
              onChange={change}
              error={errors.newPassword}
            />
            <PasswordStrength password={form.newPassword} />
          </div>
          <PasswordInput
            label="Confirm new password"
            name="confirm"
            autoComplete="new-password"
            value={form.confirm}
            onChange={change}
            error={errors.confirm}
          />
        </div>
      </Section>
    </form>
  );
}

// ---------------- Logged-in devices ----------------
const deviceName = (ua = "") => {
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "?";
  return { name: `${browser} · ${os}`, mobile: /Android|iPhone|iPad/.test(ua) };
};

function DevicesSection() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState(null);
  const [busyId, setBusyId] = useState("");

  const load = () =>
    authApi
      .getSessions()
      .then((result) => setSessions(result.sessions))
      .catch((err) => toast.error(getErrorMessage(err)));

  useEffect(() => {
    load();
  }, []);

  const revoke = async (id) => {
    setBusyId(id);
    try {
      await authApi.revokeSession(id);
      toast.success(t("Device logged out"));
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  };

  const signOutEverywhere = async () => {
    try {
      await authApi.logoutAllDevices();
      navigate("/", { replace: true }); // home first, then end the session
      clearSession();
      toast.success(t("Logged out from all devices"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Section
      title="Devices"
      description="Everywhere you're logged in right now. Log out any device you don't recognise."
      footer={
        <>
          <p className="text-xs text-stone-500">{t("Lost a device? Log out of all of them.")}</p>
          <Button variant="secondary" size="sm" onClick={signOutEverywhere}>
            {t("Log out everywhere")}
          </Button>
        </>
      }
    >
      {!sessions ? (
        <div className="flex justify-center py-6 text-stone-400">
          <Spinner />
        </div>
      ) : (
        <ul className="-my-3 divide-y divide-stone-100">
          {sessions.map((s) => {
            const device = deviceName(s.userAgent);
            const Icon = device.mobile ? Smartphone : Monitor;
            return (
              <li key={s.id} className="flex items-center justify-between gap-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-stone-100 text-stone-500">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-stone-900">
                      {device.name}
                      {s.isCurrent && <span className="ml-2 text-xs font-normal text-emerald-700">· {t("This device")}</span>}
                    </p>
                    <p className="truncate text-xs text-stone-500">
                      {s.ip} · {t("last active")} {formatDate(s.lastUsedAt, true)}
                    </p>
                  </div>
                </div>
                {!s.isCurrent && (
                  <Button variant="ghost" size="sm" loading={busyId === s.id} onClick={() => revoke(s.id)}>
                    {t("Log out")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

// ---------------- Delete account ----------------
function AccountSection() {
  const { user } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isAdmin = [ROLES.SUPER_ADMIN, ROLES.OWNER].includes(user.role);

  return (
    <div className="space-y-6">
      <Section title="Account" description="Facts about your account.">
        <dl className="-my-3 divide-y divide-stone-100 text-sm">
          {[
            [t("Role"), <RoleBadge key="r" role={user.role} />],
            [t("Email"), t(user.isEmailVerified ? "Verified" : "Not verified")],
            [t("Created"), formatDate(user.createdAt, true)],
            [t("Last login"), formatDate(user.lastLoginAt, true)],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-3">
              <dt className="text-stone-500">{label}</dt>
              <dd className="text-stone-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        tone="danger"
        title="Delete account"
        description={
          isAdmin
            ? "An owner's account can't be deleted here, because the business records belong to it."
            : "Permanently removes your profile, photo and every session. This can't be undone."
        }
        footer={
          !isAdmin && (
            <>
              <p className="text-xs text-red-800/80">{t("You will be asked for your password.")}</p>
              <Button variant="danger" size="sm" onClick={() => setConfirmOpen(true)}>
                {t("Delete account")}
              </Button>
            </>
          )
        }
      />

      {confirmOpen && <DeleteDialog onClose={() => setConfirmOpen(false)} />}
    </div>
  );
}

function DeleteDialog({ onClose }) {
  const { clearSession } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await authApi.deleteAccount(password);
      navigate("/", { replace: true }); // home first, then end the session
      clearSession();
      toast.success(result.message);
    } catch (err) {
      setError(getFieldErrors(err).password || getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <Modal open onClose={onClose} labelledBy="delete-title">
      <h2 id="delete-title" className="pr-6 font-display text-xl font-semibold leading-tight text-stone-900">
        {t("Delete your account?")}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-stone-500">
        {t("Your profile, photo and sessions will be removed for good. They cannot be brought back.")}
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <PasswordInput
          label="Your password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError("");
          }}
          error={error}
        />
        <Input
          label={t("Type {{text}} to confirm", { text: "DELETE" })}
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          autoComplete="off"
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button type="submit" variant="danger" loading={loading} disabled={!password || confirmText !== "DELETE"}>
            {t("Delete forever")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

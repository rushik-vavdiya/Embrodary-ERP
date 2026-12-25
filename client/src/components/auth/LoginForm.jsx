import { useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext.js";
import Input, { PasswordInput } from "../Input.jsx";
import Button from "../Button.jsx";
import AuthHeader, { SwitchLine } from "./AuthHeader.jsx";
import { getErrorCode, getErrorMessage, getFieldErrors } from "../../utils/errors.js";
import { isEmail, isPhone } from "../../utils/validate.js";
import { t } from "../../lib/i18n.js";

export default function LoginForm({ titleId, go, email: startEmail }) {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: startEmail || "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!isEmail(form.email) && !isPhone(form.email)) next.email = "Enter your email or phone number";
    if (!form.password) next.password = "Enter your password";
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(t("Welcome back, {{name}}", { name: user.name.split(" ")[0] }));
    } catch (error) {
      if (getErrorCode(error) === "EMAIL_NOT_VERIFIED") {
        toast(getErrorMessage(error));
        go("verify", { email: form.email.trim().toLowerCase(), codeSent: true });
        return;
      }
      setErrors({ ...getFieldErrors(error), password: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeader id={titleId} title="Welcome back" subtitle="Log in to continue." />

      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input
          label="Email or phone"
          name="email"
          placeholder="you@example.com"
          autoComplete="username"
          value={form.email}
          onChange={change}
          error={errors.email}
        />
        <PasswordInput
          label="Password"
          name="password"
          autoComplete="current-password"
          value={form.password}
          onChange={change}
          error={errors.password}
          labelAside={
            <button
              type="button"
              onClick={() => go("forgot", { email: isEmail(form.email) ? form.email : "" })}
              className="text-[13px] text-stone-500 underline-offset-4 transition hover:text-stone-900 hover:underline"
            >
              {t("Forgot password?")}
            </button>
          }
        />
        <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
          {t("Log in")}
        </Button>
      </form>

      <SwitchLine text="New here?" action="Register your business" onClick={() => go("register")} />
    </>
  );
}

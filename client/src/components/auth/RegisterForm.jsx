import { useState } from "react";
import toast from "react-hot-toast";
import Input, { PasswordInput } from "../Input.jsx";
import Button from "../Button.jsx";
import AvatarPicker from "../AvatarPicker.jsx";
import PasswordStrength from "../PasswordStrength.jsx";
import AuthHeader, { SwitchLine } from "./AuthHeader.jsx";
import { registerUser } from "../../api/auth.api.js";
import { getErrorMessage, getFieldErrors } from "../../utils/errors.js";
import { isEmail, isPhone, passwordError } from "../../utils/validate.js";
import { lang, t } from "../../lib/i18n.js";

const emptyForm = {
  businessName: "",
  name: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
};

const checkForm = (form) => {
  const errors = {};
  if (form.businessName.trim().length < 2) errors.businessName = "Enter your business name";
  if (form.name.trim().length < 2) errors.name = "Enter your full name";
  if (!isEmail(form.email)) errors.email = "Enter a valid email";
  if (!isPhone(form.phone)) errors.phone = "Include the country code, e.g. +91";
  const pwError = passwordError(form.password);
  if (pwError) errors.password = pwError;
  if (form.confirmPassword !== form.password) errors.confirmPassword = "Passwords don't match";
  return errors;
};

export default function RegisterForm({ titleId, go }) {
  const [form, setForm] = useState(emptyForm);
  const [avatar, setAvatar] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => ({ ...e, [name]: "" }));
  };
  const change = (e) => set(e.target.name, e.target.value);

  const submit = async (e) => {
    e.preventDefault();
    const next = checkForm(form);
    setErrors(next);
    if (Object.keys(next).length) return;

    // multipart/form-data so the photo goes in the same request
    const body = new FormData();
    ["businessName", "name", "email", "phone", "password"].forEach((key) => body.append(key, form[key]));
    body.append("language", lang());
    if (avatar) body.append("avatar", avatar);

    setLoading(true);
    try {
      const result = await registerUser(body);
      toast.success(t("Account created. Check your email for the code."));
      go("verify", { email: result.email, codeSent: true });
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeader id={titleId} title="Register your business" subtitle="You become the owner. You can add your staff after logging in." />

      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Business name" name="businessName" autoComplete="organization" value={form.businessName} onChange={change} error={errors.businessName} />
        <AvatarPicker file={avatar} onChange={setAvatar} />

        <Input
          label="Your full name"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={change}
          error={errors.name}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={form.email}
          onChange={change}
          error={errors.email}
        />
        <Input
          label="Phone"
          name="phone"
          type="tel"
          placeholder="+91 98765 43210"
          autoComplete="tel"
          value={form.phone}
          onChange={change}
          error={errors.phone}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="new-password"
            value={form.password}
            onChange={change}
            error={errors.password}
          />
          <PasswordInput
            label="Confirm password"
            name="confirmPassword"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={change}
            error={errors.confirmPassword}
          />
        </div>
        <PasswordStrength password={form.password} />
        {!form.password && !errors.password && (
          <p className="-mt-2 text-xs text-stone-500">{t("At least 8 characters, with a letter and a number.")}</p>
        )}

        <Button type="submit" size="lg" loading={loading} className="w-full">
          {t("Create account")}
        </Button>
      </form>

      <SwitchLine text="Already have an account?" action="Log in" onClick={() => go("login")} />
    </>
  );
}

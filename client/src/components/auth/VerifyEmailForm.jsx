import { useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext.js";
import Input from "../Input.jsx";
import Button from "../Button.jsx";
import OtpInput from "../OtpInput.jsx";
import AuthHeader, { ResendLine, SwitchLine } from "./AuthHeader.jsx";
import useCountdown from "../../hooks/useCountdown.js";
import { resendVerification } from "../../api/auth.api.js";
import { getErrorMessage } from "../../utils/errors.js";
import { isEmail } from "../../utils/validate.js";
import { t } from "../../lib/i18n.js";

export default function VerifyEmailForm({ titleId, go, email: knownEmail, codeSent }) {
  const { verifyEmail } = useAuth();
  const [email, setEmail] = useState(knownEmail || "");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useCountdown(codeSent ? 60 : 0);

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) return setError(t("Enter a valid email"));
    if (otp.length !== 6) return setError(t("Enter all 6 digits"));

    setLoading(true);
    try {
      await verifyEmail(email.trim().toLowerCase(), otp);
      toast.success(t("Email verified. You're in."));
    } catch (err) {
      setError(getErrorMessage(err));
      setOtp("");
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (!isEmail(email)) return setError(t("Enter a valid email"));
    setSending(true);
    try {
      await resendVerification(email.trim().toLowerCase());
      toast.success(t("A new code is on its way"));
      setWait(60);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <AuthHeader
        id={titleId}
        title="Check your inbox"
        subtitle={
          knownEmail ? (
            t("Enter the 6-digit code we sent to {{email}}.", { email: knownEmail })
          ) : (
            "Enter your email and the 6-digit code we sent you."
          )
        }
      />

      <form onSubmit={submit} className="space-y-5" noValidate>
        {!knownEmail && (
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
          />
        )}
        <OtpInput
          value={otp}
          onChange={(v) => {
            setOtp(v);
            setError("");
          }}
          error={error}
        />
        <Button type="submit" size="lg" loading={loading} className="w-full">
          {t("Verify email")}
        </Button>
      </form>

      <ResendLine wait={wait} sending={sending} onResend={resend} label="No email? Check spam, or" />
      <SwitchLine text="Wrong account?" action="Back to log in" onClick={() => go("login")} />
    </>
  );
}

import { env } from "../../config/env.js";

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const layout = (title, intro, code, minutes) => `
<div style="font-family:Arial,sans-serif;background:#f4f4f5;padding:32px 0">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px">
    <h2 style="margin:0 0 8px;color:#18181b">${title}</h2>
    <p style="color:#52525b;line-height:1.5">${intro}</p>
    <div style="margin:24px 0;text-align:center">
      <span style="display:inline-block;font-size:32px;letter-spacing:10px;font-weight:bold;
        color:#0f766e;background:#f0fdfa;padding:14px 24px;border-radius:10px">${code}</span>
    </div>
    <p style="color:#71717a;font-size:13px">This code expires in ${minutes} minutes.
      If you did not ask for it, you can ignore this email.</p>
    <p style="color:#a1a1aa;font-size:12px;margin-top:24px">— ${env.MAIL_FROM_NAME}</p>
  </div>
</div>`;

export const verifyEmailMail = (name, code) => ({
  subject: `${code} is your verification code`,
  text: `Hi ${name}, your email verification code is ${code}. It expires in ${env.OTP_EXPIRES_MINUTES} minutes.`,
  html: layout(
    "Verify your email",
    `Hi ${escapeHtml(name)}, use this code to verify your email address.`,
    code,
    env.OTP_EXPIRES_MINUTES
  ),
});

export const resetPasswordMail = (name, code) => ({
  subject: `${code} is your password reset code`,
  text: `Hi ${name}, your password reset code is ${code}. It expires in ${env.OTP_EXPIRES_MINUTES} minutes.`,
  html: layout(
    "Reset your password",
    `Hi ${escapeHtml(name)}, use this code to set a new password.`,
    code,
    env.OTP_EXPIRES_MINUTES
  ),
});

import nodemailer from "nodemailer";
import { env } from "./env.js";

const transporter = nodemailer.createTransport({
  host: env.MAIL_HOST,
  port: env.MAIL_PORT,
  secure: env.MAIL_PORT === 465,
  auth: { user: env.MAIL_FROM_EMAIL, pass: env.MAIL_PASSWORD },
});

export const sendMail = async ({ to, subject, html, text }) => {
  if (env.MAIL_LOG_ONLY) {
    console.log(`\n[MAIL_LOG_ONLY] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  await transporter.sendMail({
    from: `"${env.MAIL_FROM_NAME}" <${env.MAIL_FROM_EMAIL}>`,
    to,
    subject,
    html,
    text,
  });
};

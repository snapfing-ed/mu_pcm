// packages/backend/src/utils/email.js
const nodemailer = require('nodemailer');

function getTransporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) return null;

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

function htmlToPlainText(html = '') {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|tr|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&middot;/g, '·')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function wrapHtmlDocument(html = '') {
  if (/<!doctype html>/i.test(html) || /<html[\s>]/i.test(html)) return html;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:16px;background-color:#F8FAFC;color:#1E293B;">
  ${html}
</body>
</html>`;
}

/**
 * sendEmail({ to, subject, html, text, replyTo })
 * Sends multipart/alternative (plain text + HTML) for Primary inbox deliverability.
 */
async function sendEmail({ to, subject, html, text, replyTo }) {
  const transporter = getTransporter();

  if (!transporter) {
    console.warn('[email] EMAIL_USER or EMAIL_PASS not set — notification skipped');
    return;
  }

  const sender = process.env.EMAIL_USER;
  const fullHtml = wrapHtmlDocument(html);
  const plainText = text || htmlToPlainText(html);

  try {
    await transporter.sendMail({
      from: `"MU SDA PCM" <${sender}>`,
      to,
      subject,
      text: plainText,
      html: fullHtml,
      replyTo: replyTo || sender,
    });
    console.log(`[email] Sent: "${subject}" → ${to}`);
  } catch (err) {
    console.error('[email] Send failed:', err.message);
  }
}

module.exports = { sendEmail };

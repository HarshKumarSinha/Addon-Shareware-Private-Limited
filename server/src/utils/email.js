const nodemailer = require('nodemailer');

let cachedTransporter = null;
let usingEthereal = false;

async function getTransporter() {
  if (cachedTransporter) {
    return { transporter: cachedTransporter, usingEthereal };
  }

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass && !user.includes('your_')) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass }
    });
    usingEthereal = false;
    return { transporter: cachedTransporter, usingEthereal };
  }

  // Zero-config fallback: Ethereal fake SMTP inbox for local development & testing
  const testAccount = await nodemailer.createTestAccount();
  cachedTransporter = nodemailer.createTransport({
    host: testAccount.smtp.host,
    port: testAccount.smtp.port,
    secure: testAccount.smtp.secure,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass
    }
  });
  usingEthereal = true;
  console.log('[Email] SMTP not configured; using Ethereal test inbox:', testAccount.user);
  return { transporter: cachedTransporter, usingEthereal };
}

/**
 * Sends a registration confirmation email. Never throws to avoid rolling back a valid DB registration.
 */
async function sendRegistrationConfirmation({
  to,
  participantName,
  eventTitle,
  eventDate,
  startTime,
  endTime,
  venue,
  mode,
  ticketCategoryName,
  registrationCode,
  organizationName
}) {
  try {
    const { transporter, usingEthereal: isEthereal } = await getTransporter();
    const from = process.env.MAIL_FROM || `"${organizationName}" <noreply@eventhub.local>`;

    const info = await transporter.sendMail({
      from,
      to,
      subject: `Registration Confirmed: ${eventTitle} (${registrationCode})`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
          <div style="background: #0d6efd; color: #ffffff; padding: 20px 24px;">
            <h2 style="margin: 0; font-size: 20px;">You're Registered!</h2>
            <p style="margin: 6px 0 0; opacity: 0.9;">${eventTitle}</p>
          </div>
          <div style="padding: 24px; color: #1f2937;">
            <p>Hi <strong>${participantName}</strong>,</p>
            <p>Your free registration with <strong>${organizationName}</strong> is confirmed. Keep your registration ID handy for entry:</p>
            <div style="background: #f3f4f6; padding: 14px 18px; border-radius: 6px; margin: 16px 0; text-align: center;">
              <div style="font-size: 12px; text-transform: uppercase; color: #6b7280;">Registration ID</div>
              <div style="font-size: 22px; font-weight: bold; letter-spacing: 1px; color: #0d6efd;">${registrationCode}</div>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr><td style="padding: 6px 0; color: #6b7280;">Ticket Category</td><td style="padding: 6px 0; font-weight: 600;">${ticketCategoryName}</td></tr>
              <tr><td style="padding: 6px 0; color: #6b7280;">Date</td><td style="padding: 6px 0;">${eventDate}</td></tr>
              <tr><td style="padding: 6px 0; color: #6b7280;">Time</td><td style="padding: 6px 0;">${startTime} - ${endTime}</td></tr>
              <tr><td style="padding: 6px 0; color: #6b7280;">Mode</td><td style="padding: 6px 0;">${mode}</td></tr>
              <tr><td style="padding: 6px 0; color: #6b7280;">Venue / Link</td><td style="padding: 6px 0;">${venue}</td></tr>
            </table>
          </div>
        </div>
      `
    });

    const previewUrl = isEthereal ? nodemailer.getTestMessageUrl(info) : null;
    if (previewUrl) {
      console.log(`[Email] Confirmation preview URL for ${to}: ${previewUrl}`);
    }
    return { sent: true, previewUrl };
  } catch (err) {
    console.error('[Email] Failed to send confirmation email:', err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = {
  sendRegistrationConfirmation
};

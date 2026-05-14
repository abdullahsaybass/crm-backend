import nodemailer from 'nodemailer';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

// ── Singleton transporter ─────────────────────────────────────
function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  // Fall back to Ethereal (catch-all test account) when SMTP is not configured.
  // In production every env var must be set.
  if (!host || !user || !pass) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'SMTP_HOST, SMTP_USER and SMTP_PASS must be set in production'
      );
    }

    // Development: log emails to console instead of sending them
    return nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
      buffer: true,
    });
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,        // true for 465, false for other ports
    auth: { user, pass },
  });
}

let _transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!_transporter) {
    _transporter = createTransporter();
  }
  return _transporter;
}

// ── Public API ────────────────────────────────────────────────

/**
 * Send a transactional email.
 *
 * @example
 * await sendEmail({
 *   to: 'user@example.com',
 *   subject: 'Reset your password',
 *   html: '<p>Click <a href="...">here</a></p>',
 * });
 */
export async function sendEmail(options: SendEmailOptions): Promise<void> {
  const fromDefault =
    process.env.SMTP_FROM ?? `"No Reply" <noreply@${process.env.SMTP_HOST ?? 'example.com'}>`;

  const info = await getTransporter().sendMail({
    from: options.from ?? fromDefault,
    to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });

  // In dev the transport writes to a buffer — log the preview so you can
  // inspect what would have been sent without a real SMTP server.
  if (process.env.NODE_ENV !== 'production' && info.message) {
    console.log(
      '[email:dev] Message buffered:\n',
      info.message.toString()
    );
  }
}
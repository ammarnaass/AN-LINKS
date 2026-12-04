export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
}

export interface SendEmailResult {
  sent: boolean;
  provider: "resend" | "console";
  messageId?: string;
  error?: string;
}

/**
 * Dispatches transactional email via Resend REST API when `RESEND_API_KEY` is configured,
 * or safely logs to stdout in local development/test environments.
 */
export async function sendTransactionalEmail(
  payload: SendEmailPayload
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || "AN LINKS <noreply@anlinks.app>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.error("[MAILER:PROD] RESEND_API_KEY is missing; skipping outbound email delivery");
      return { sent: false, provider: "console", error: "RESEND_API_KEY is missing" };
    }
    console.log(`[MAILER:DEV] To=${payload.to} | Subject="${payload.subject}"`);
    return { sent: true, provider: "console" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        from: fromAddress,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        ...(payload.headers ? { headers: payload.headers } : {}),
      }),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "Unknown error");
      return {
        sent: false,
        provider: "resend",
        error: `HTTP ${res.status}: ${errorText}`,
      };
    }

    const json = (await res.json().catch(() => ({}))) as { id?: string };
    return { sent: true, provider: "resend", messageId: json.id };
  } catch (err) {
    return {
      sent: false,
      provider: "resend",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

function resolveAppBaseUrl(): string {
  const vercelUrl = process.env.VERCEL_URL?.trim().replace(/^https?:\/\//, "");
  const raw =
    process.env.NEXTAUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (vercelUrl ? `https://${vercelUrl}` : "https://anlinks.dev");
  return raw.replace(/\/$/, "");
}

/**
 * Sends a localized RTL Arabic password reset email with a 1-hour expiry notice.
 */
export async function sendPasswordResetEmail(
  email: string,
  token: string
): Promise<SendEmailResult> {
  const baseUrl = resolveAppBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

  const html = `
    <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
      <h2 style="color: #4edea3; margin-top: 0;">استعادة كلمة المرور | AN LINKS</h2>
      <p style="line-height: 1.7; color: #cbd5e1;">
        تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك. اضغط على الزر أدناه لتعيين كلمة مرور جديدة (صالح لمدة ساعة واحدة):
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${resetUrl}" style="background: #4edea3; color: #052e16; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: bold; display: inline-block;">
          تعيين كلمة مرور جديدة
        </a>
      </div>
      <p style="font-size: 12px; color: #94a3b8;">
        إذا لم تطلب تغيير كلمة المرور، يمكنك تجاهل هذه الرسالة بأمان.
      </p>
    </div>
  `;

  return sendTransactionalEmail({
    to: email,
    subject: "إعادة تعيين كلمة المرور | AN LINKS",
    html,
    text: `لإعادة تعيين كلمة المرور، افتح الرابط التالي: ${resetUrl}`,
  });
}

/**
 * Sends a localized RTL Arabic email verification message with a 24-hour expiry notice.
 */
export async function sendVerificationEmail(
  email: string,
  token: string
): Promise<SendEmailResult> {
  const baseUrl = resolveAppBaseUrl();
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;

  const html = `
    <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
      <h2 style="color: #4edea3; margin-top: 0;">تأكيد البريد الإلكتروني | AN LINKS</h2>
      <p style="line-height: 1.7; color: #cbd5e1;">
        مرحباً بك في AN LINKS! اضغط على الزر أدناه لتأكيد بريدك الإلكتروني وتفعيل حسابك بالكامل (صالح لمدة 24 ساعة):
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${verifyUrl}" style="background: #4edea3; color: #052e16; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: bold; display: inline-block;">
          تأكيد البريد الإلكتروني
        </a>
      </div>
      <p style="font-size: 12px; color: #94a3b8;">
        إذا لم تقم بإنشاء حساب في AN LINKS، يمكنك تجاهل هذه الرسالة بأمان.
      </p>
    </div>
  `;

  return sendTransactionalEmail({
    to: email,
    subject: "تأكيد البريد الإلكتروني | AN LINKS",
    html,
    text: `لتأكيد بريدك الإلكتروني، افتح الرابط التالي: ${verifyUrl}`,
  });
}

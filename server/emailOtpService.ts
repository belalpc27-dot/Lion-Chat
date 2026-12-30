import crypto from "crypto";
import dns from "node:dns/promises";
import nodemailer from "nodemailer";

export type EmailOtpPurpose = "signup" | "login";

interface OtpRecord {
  email: string;
  purpose: EmailOtpPurpose;
  salt: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  lastSentAt: number;
  windowStartAt: number;
  sentCountInWindow: number;
}

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const OTP_MAX_SENDS_PER_HOUR = 6;
const OTP_MAX_VERIFY_ATTEMPTS = 5;

const IP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const IP_MAX_SENDS_PER_WINDOW = 20;

const otpSecret =
  (process.env.OTP_HMAC_SECRET && process.env.OTP_HMAC_SECRET.trim()) ||
  crypto.randomBytes(32).toString("hex");

const otpStore = new Map<string, OtpRecord>();
const ipRateStore = new Map<string, { windowStartAt: number; count: number }>();

const BLOCKED_INTERNAL_OR_FAKE_DOMAINS = new Set([
  "arabvoice.com",
  "phone.arabvoice.com",
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "test.org",
  "localhost",
  "local",
  "invalid",
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "10minutemail.com",
  "10minutemail.net",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "sharklasers.com",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "trashmail.com",
  "trashmail.net",
  "throwawaymail.com",
  "getnada.com",
  "fakeinbox.com",
  "dispostable.com",
  "mohmal.com",
  "maildrop.cc",
  "emailondeck.com",
  "tempail.com",
  "burnermail.io",
  "mintemail.com",
  "spamgourmet.com",
  "mailnesia.com",
  "mytemp.email",
  "tempr.email",
  "dropmail.me",
  "inboxkitten.com",
  "harakirimail.com",
  "crazymailing.com",
  "tmpmail.org",
  "tmpmail.net",
  "moakt.com",
  "emailfake.com",
  "generator.email",
]);

setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of otpStore.entries()) {
    if (now > rec.expiresAt + OTP_RATE_WINDOW_MS) {
      otpStore.delete(key);
    }
  }
  for (const [ip, rec] of ipRateStore.entries()) {
    if (now - rec.windowStartAt > IP_WINDOW_MS) {
      ipRateStore.delete(ip);
    }
  }
}, 5 * 60 * 1000).unref();

export function normalizeEmailAddress(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

export function isSyntacticallyValidRealEmail(email: string): { valid: boolean; reason?: string } {
  if (!email || email.length > 160) {
    return { valid: false, reason: "يرجى إدخال بريد إلكتروني صحيح" };
  }
  if (/[\s<>()[\]\\,;:]/.test(email)) {
    return { valid: false, reason: "صيغة البريد الإلكتروني غير صالحة" };
  }
  const parts = email.split("@");
  if (parts.length !== 2) {
    return { valid: false, reason: "يرجى إدخال بريد إلكتروني حقيقي بصيغة صحيحة" };
  }
  const [localPart, domain] = parts;
  if (!localPart || localPart.length > 64 || localPart.startsWith(".") || localPart.endsWith(".") || localPart.includes("..")) {
    return { valid: false, reason: "صيغة البريد الإلكتروني غير صالحة" };
  }
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(localPart)) {
    return { valid: false, reason: "صيغة البريد الإلكتروني تحتوي على رموز غير صالحة" };
  }
  if (!domain || domain.length > 253 || !domain.includes(".") || domain.startsWith(".") || domain.endsWith(".") || domain.includes("..")) {
    return { valid: false, reason: "يرجى إدخال نطاق بريد إلكتروني حقيقي" };
  }
  const labels = domain.split(".");
  const tld = labels[labels.length - 1];
  if (!tld || tld.length < 2 || !/^[a-z]{2,24}$/i.test(tld)) {
    return { valid: false, reason: "نطاق البريد الإلكتروني غير صالح" };
  }
  if (BLOCKED_INTERNAL_OR_FAKE_DOMAINS.has(domain)) {
    return { valid: false, reason: "لا يُسمح باستخدام البريد الوهمي أو المؤقت، يرجى استخدام بريدك الإلكتروني الحقيقي" };
  }
  for (const blocked of BLOCKED_INTERNAL_OR_FAKE_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) {
      return { valid: false, reason: "لا يُسمح باستخدام هذا النطاق، يرجى استخدام بريد إلكتروني حقيقي" };
    }
  }
  return { valid: true };
}

export async function verifyEmailDomainHasMx(email: string): Promise<{ valid: boolean; reason?: string }> {
  const syntaxCheck = isSyntacticallyValidRealEmail(email);
  if (!syntaxCheck.valid) return syntaxCheck;

  const domain = email.split("@")[1];
  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error("DNS timeout"), { code: "ETIMEOUT" })), 4000)
    );
    const records = await Promise.race([dns.resolveMx(domain), timeoutPromise]);
    if (!Array.isArray(records) || records.length === 0 || !records.some((r) => r && r.exchange && r.exchange.trim() !== "")) {
      return { valid: false, reason: "نطاق هذا البريد الإلكتروني غير قادر على استقبال الرسائل، تأكد من كتابة بريدك الحقيقي" };
    }
    return { valid: true };
  } catch (err: any) {
    const code = String(err?.code || "");
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "ENOENT" || code === "ENOTIMP") {
      return { valid: false, reason: "نطاق البريد الإلكتروني غير موجود أو لا يستقبل رسائل البريد" };
    }
    // Transient DNS timeout/servfail: allow syntax-validated domains to proceed to delivery attempt
    return { valid: true };
  }
}

export type EmailDeliveryMode = "gmail" | "smtp" | "resend" | "none";

export interface EmailDeliveryConfig {
  mode: EmailDeliveryMode;
  from: string;
  gmailUser?: string;
  gmailPass?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
  resendApiKey?: string;
}

function readEnvClean(key: string): string {
  const raw = String(process.env[key] || "").trim();
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}

function resolveGmailFromHeader(rawFrom: string, gmailUser: string): string {
  if (!rawFrom) {
    return `Lion Chat <${gmailUser}>`;
  }
  // If user configured only a display name without an email address, attach gmailUser
  if (!rawFrom.includes("@")) {
    return `${rawFrom} <${gmailUser}>`;
  }
  const lower = rawFrom.toLowerCase();
  // Avoid leftover placeholder/Resend sender addresses when delivering via Gmail SMTP
  if (lower.includes("@resend.dev") || lower.includes("@example.com") || lower.includes("@arabvoice.com")) {
    return `Lion Chat <${gmailUser}>`;
  }
  // Wrap bare email address with app display name for cleaner inbox presentation
  if (!rawFrom.includes("<") && !rawFrom.includes(">")) {
    return `Lion Chat <${rawFrom}>`;
  }
  return rawFrom;
}

export function getEmailDeliveryConfig(): EmailDeliveryConfig {
  const explicitFrom = readEnvClean("EMAIL_FROM");

  // 1. Prefer Gmail SMTP when GMAIL_USER & GMAIL_APP_PASSWORD are provided
  const rawGmailUser = readEnvClean("GMAIL_USER");
  const rawGmailPass = readEnvClean("GMAIL_APP_PASSWORD").replace(/\s+/g, "");
  if (rawGmailUser && rawGmailPass) {
    const gmailUser = rawGmailUser.includes("@") ? rawGmailUser : `${rawGmailUser}@gmail.com`;
    return {
      mode: "gmail",
      from: resolveGmailFromHeader(explicitFrom, gmailUser),
      gmailUser,
      gmailPass: rawGmailPass,
    };
  }

  // 2. Generic custom SMTP fallback
  const smtpHost = readEnvClean("SMTP_HOST");
  const smtpUser = readEnvClean("SMTP_USER");
  const smtpPass = readEnvClean("SMTP_PASS");
  if (smtpHost && smtpUser && smtpPass) {
    const smtpPort = Number(readEnvClean("SMTP_PORT")) || 465;
    const smtpSecureEnv = readEnvClean("SMTP_SECURE").toLowerCase();
    const smtpSecure = smtpSecureEnv ? smtpSecureEnv === "true" : smtpPort === 465;
    return {
      mode: "smtp",
      from: explicitFrom || `Lion Chat <${smtpUser}>`,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPass,
    };
  }

  // 3. Resend API fallback
  const resendApiKey = readEnvClean("RESEND_API_KEY");
  if (resendApiKey) {
    return {
      mode: "resend",
      from: explicitFrom || "Lion Chat <onboarding@resend.dev>",
      resendApiKey,
    };
  }

  return { mode: "none", from: "" };
}

export function isEmailDeliveryConfigured(): boolean {
  return getEmailDeliveryConfig().mode !== "none";
}

function createGmailTransporter(user: string, pass: string, port: 465 | 587) {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port,
    secure: port === 465,
    ...(port === 587 ? { requireTLS: true } : {}),
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function isSmtpConnectionRetryableError(err: any): boolean {
  const code = String(err?.code || "").toUpperCase();
  return (
    code === "ETIMEDOUT" ||
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ENETUNREACH" ||
    code === "EHOSTUNREACH" ||
    code === "ESOCKET"
  );
}

export async function verifyEmailDeliveryConnection(): Promise<{
  configured: boolean;
  ok: boolean;
  mode: EmailDeliveryMode;
  port?: number;
  errorCode?: string;
}> {
  const cfg = getEmailDeliveryConfig();
  if (cfg.mode === "none") {
    return { configured: false, ok: false, mode: "none", errorCode: "NOT_CONFIGURED" };
  }
  if (cfg.mode === "resend") {
    return { configured: true, ok: true, mode: "resend" };
  }
  if (cfg.mode === "gmail" && cfg.gmailUser && cfg.gmailPass) {
    try {
      const t465 = createGmailTransporter(cfg.gmailUser, cfg.gmailPass, 465);
      await t465.verify();
      return { configured: true, ok: true, mode: "gmail", port: 465 };
    } catch (err465: any) {
      if (isSmtpConnectionRetryableError(err465)) {
        try {
          const t587 = createGmailTransporter(cfg.gmailUser, cfg.gmailPass, 587);
          await t587.verify();
          return { configured: true, ok: true, mode: "gmail", port: 587 };
        } catch (err587: any) {
          return {
            configured: true,
            ok: false,
            mode: "gmail",
            port: 587,
            errorCode: String(err587?.code || err587?.responseCode || "SMTP_VERIFY_FAILED"),
          };
        }
      }
      return {
        configured: true,
        ok: false,
        mode: "gmail",
        port: 465,
        errorCode: String(err465?.code || err465?.responseCode || "SMTP_VERIFY_FAILED"),
      };
    }
  }
  if (cfg.mode === "smtp" && cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: cfg.smtpHost,
        port: cfg.smtpPort || 465,
        secure: Boolean(cfg.smtpSecure),
        auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });
      await transporter.verify();
      return { configured: true, ok: true, mode: "smtp", port: cfg.smtpPort || 465 };
    } catch (err: any) {
      return {
        configured: true,
        ok: false,
        mode: "smtp",
        port: cfg.smtpPort || 465,
        errorCode: String(err?.code || err?.responseCode || "SMTP_VERIFY_FAILED"),
      };
    }
  }
  return { configured: false, ok: false, mode: "none", errorCode: "NOT_CONFIGURED" };
}

function buildVerificationEmailContent(code: string, purpose: EmailOtpPurpose) {
  const titleAr = purpose === "signup" ? "تأكيد إنشاء حساب جديد في Lion Chat" : "رمز تسجيل الدخول إلى Lion Chat";
  const introAr =
    purpose === "signup"
      ? "استخدم رمز التحقق التالي لتأكيد بريدك الإلكتروني وإتمام إنشاء حسابك الجديد:"
      : "استخدم رمز التحقق التالي لإتمام تسجيل الدخول إلى حسابك:";

  const text = `${titleAr}\n\n${introAr}\n\nرمز التحقق: ${code}\n\nصلاحية الرمز: 10 دقائق.\nإذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة.`;

  const html = `
  <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #0D0A18; color: #FFFFFF; padding: 32px 16px;">
    <div style="max-width: 460px; margin: 0 auto; background: linear-gradient(180deg, #1A1230 0%, #120C22 100%); border: 1px solid rgba(139, 92, 246, 0.35); border-radius: 22px; padding: 28px 24px; text-align: center;">
      <div style="font-size: 24px; font-weight: 900; color: #FDE68A; margin-bottom: 8px;">Lion Chat 👑</div>
      <div style="font-size: 16px; font-weight: 700; color: #EDE9FE; margin-bottom: 14px;">${titleAr}</div>
      <p style="font-size: 13px; line-height: 1.7; color: #C4B5FD; margin: 0 0 22px 0;">${introAr}</p>
      <div style="display: inline-block; background: rgba(245, 158, 11, 0.14); border: 1.5px solid #F59E0B; border-radius: 16px; padding: 14px 28px; margin-bottom: 20px;">
        <span style="font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #FDE68A; font-family: monospace;">${code}</span>
      </div>
      <p style="font-size: 12px; color: #A78BFA; margin: 0 0 8px 0;">هذا الرمز صالح لمدة <strong>10 دقائق</strong> فقط ولمرة واحدة.</p>
      <p style="font-size: 11px; color: #7C719C; margin: 0;">لا تشارك هذا الرمز مع أي شخص. إذا لم تقم بهذا الطلب يمكنك تجاهل الرسالة بأمان.</p>
    </div>
  </div>`;

  return { subject: `${code} — ${titleAr}`, text, html };
}

async function sendRealVerificationEmail(to: string, code: string, purpose: EmailOtpPurpose): Promise<void> {
  const cfg = getEmailDeliveryConfig();
  if (cfg.mode === "none") {
    throw Object.assign(new Error("Email provider not configured"), { code: "EMAIL_PROVIDER_NOT_CONFIGURED" });
  }

  const { subject, text, html } = buildVerificationEmailContent(code, purpose);

  if (cfg.mode === "resend") {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [to],
        subject,
        text,
        html,
      }),
    });
    if (!resp.ok) {
      console.error("[Email OTP Resend Error]: status", resp.status);
      throw Object.assign(new Error(`Resend API error ${resp.status}`), { code: "EMAIL_SEND_FAILED" });
    }
    return;
  }

  if (cfg.mode === "gmail" && cfg.gmailUser && cfg.gmailPass) {
    const mailOptions = { from: cfg.from, to, subject, text, html };
    try {
      const t465 = createGmailTransporter(cfg.gmailUser, cfg.gmailPass, 465);
      await t465.sendMail(mailOptions);
      return;
    } catch (err465: any) {
      if (isSmtpConnectionRetryableError(err465)) {
        const t587 = createGmailTransporter(cfg.gmailUser, cfg.gmailPass, 587);
        await t587.sendMail(mailOptions);
        return;
      }
      throw err465;
    }
  }

  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort || 465,
    secure: Boolean(cfg.smtpSecure),
    auth: {
      user: cfg.smtpUser,
      pass: cfg.smtpPass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  await transporter.sendMail({
    from: cfg.from,
    to,
    subject,
    text,
    html,
  });
}

function computeOtpHash(purpose: EmailOtpPurpose, email: string, salt: string, code: string): string {
  return crypto
    .createHmac("sha256", otpSecret)
    .update(`${purpose}:${email}:${salt}:${code}`)
    .digest("hex");
}

export async function issueAndSendEmailOtp(params: {
  email: string;
  purpose: EmailOtpPurpose;
  clientIp: string;
}): Promise<{ ok: true; cooldownSeconds: number; expiresInSeconds: number } | { ok: false; status: number; error: string; code?: string; retryAfterSeconds?: number }> {
  const email = normalizeEmailAddress(params.email);
  const purpose = params.purpose;
  const ipKey = params.clientIp || "unknown";

  if (!isEmailDeliveryConfigured()) {
    return {
      ok: false,
      status: 503,
      code: "EMAIL_PROVIDER_NOT_CONFIGURED",
      error: "خدمة إرسال رمز التحقق عبر البريد غير مفعّلة بعد على الخادم. يرجى إضافة بيانات SMTP أو Resend في إعدادات الخادم.",
    };
  }

  const now = Date.now();
  const ipEntry = ipRateStore.get(ipKey);
  if (ipEntry && now - ipEntry.windowStartAt <= IP_WINDOW_MS) {
    if (ipEntry.count >= IP_MAX_SENDS_PER_WINDOW) {
      return {
        ok: false,
        status: 429,
        error: "تم إرسال طلبات كثيرة من هذا الجهاز. يرجى الانتظار قليلاً والمحاولة لاحقاً.",
      };
    }
  }

  const mxCheck = await verifyEmailDomainHasMx(email);
  if (!mxCheck.valid) {
    return {
      ok: false,
      status: 400,
      error: mxCheck.reason || "يرجى إدخال بريد إلكتروني حقيقي وصالح",
    };
  }

  const storeKey = `${purpose}:${email}`;
  const existing = otpStore.get(storeKey);
  if (existing) {
    const elapsedSinceLast = now - existing.lastSentAt;
    if (elapsedSinceLast < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedSinceLast) / 1000);
      return {
        ok: false,
        status: 429,
        retryAfterSeconds: waitSec,
        error: `يرجى الانتظار ${waitSec} ثانية قبل إعادة إرسال الرمز`,
      };
    }
    if (now - existing.windowStartAt <= OTP_RATE_WINDOW_MS && existing.sentCountInWindow >= OTP_MAX_SENDS_PER_HOUR) {
      return {
        ok: false,
        status: 429,
        error: "تم تجاوز الحد الأقصى لإرسال رموز التحقق لهذا البريد. حاول مجدداً بعد ساعة.",
      };
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString("hex");
  const codeHash = computeOtpHash(purpose, email, salt, code);

  try {
    await sendRealVerificationEmail(email, code, purpose);
  } catch (err: any) {
    if (err?.code === "EMAIL_PROVIDER_NOT_CONFIGURED") {
      return {
        ok: false,
        status: 503,
        code: "EMAIL_PROVIDER_NOT_CONFIGURED",
        error: "خدمة إرسال رمز التحقق عبر البريد غير مفعّلة بعد على الخادم.",
      };
    }
    console.error("[Send Verification Email Failed]:", err?.code || err?.responseCode || "UNKNOWN_ERROR");
    return {
      ok: false,
      status: 502,
      error: "تعذر إرسال رمز التحقق إلى هذا البريد الإلكتروني. تأكد من صحة عنوان البريد أو حاول مرة أخرى.",
    };
  }

  const windowReset = !existing || now - existing.windowStartAt > OTP_RATE_WINDOW_MS;
  otpStore.set(storeKey, {
    email,
    purpose,
    salt,
    codeHash,
    expiresAt: now + OTP_EXPIRY_MS,
    attempts: 0,
    maxAttempts: OTP_MAX_VERIFY_ATTEMPTS,
    lastSentAt: now,
    windowStartAt: windowReset ? now : existing.windowStartAt,
    sentCountInWindow: windowReset ? 1 : existing.sentCountInWindow + 1,
  });

  if (!ipEntry || now - ipEntry.windowStartAt > IP_WINDOW_MS) {
    ipRateStore.set(ipKey, { windowStartAt: now, count: 1 });
  } else {
    ipEntry.count += 1;
  }

  return {
    ok: true,
    cooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
  };
}

export function verifyAndConsumeEmailOtp(params: {
  email: string;
  purpose: EmailOtpPurpose;
  code: string;
}): { valid: true } | { valid: false; status: number; error: string } {
  const email = normalizeEmailAddress(params.email);
  const cleanCode = typeof params.code === "string" ? params.code.replace(/\s+/g, "").trim() : "";
  const storeKey = `${params.purpose}:${email}`;

  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false, status: 400, error: "يرجى إدخال رمز التحقق المكوّن من ٦ أرقام" };
  }

  const record = otpStore.get(storeKey);
  if (!record) {
    return { valid: false, status: 400, error: "يرجى طلب رمز تحقق جديد إلى بريدك الإلكتروني أولاً" };
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(storeKey);
    return { valid: false, status: 400, error: "انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد" };
  }

  if (record.attempts >= record.maxAttempts) {
    otpStore.delete(storeKey);
    return { valid: false, status: 429, error: "تم استنفاد محاولات التحقق الخاطئة، يرجى طلب رمز جديد" };
  }

  const candidateHash = computeOtpHash(params.purpose, email, record.salt, cleanCode);
  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const candidateBuf = Buffer.from(candidateHash, "hex");
  const matched =
    expectedBuf.length === candidateBuf.length &&
    crypto.timingSafeEqual(expectedBuf, candidateBuf);

  if (!matched) {
    record.attempts += 1;
    const remaining = Math.max(0, record.maxAttempts - record.attempts);
    if (remaining === 0) {
      otpStore.delete(storeKey);
      return { valid: false, status: 429, error: "تم إدخال رمز خاطئ عدة مرات، يرجى طلب رمز تحقق جديد" };
    }
    return {
      valid: false,
      status: 401,
      error: `رمز التحقق غير صحيح (تبقّى ${remaining} محاولات)`,
    };
  }

  otpStore.delete(storeKey);
  return { valid: true };
}

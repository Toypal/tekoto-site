import { db } from "./checkout";

export type VerificationRecord = {
  id: string;
  email: string;
  phone: string;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  email_sent_at: string | null;
  sms_sent_at: string | null;
  email_sends: number;
  sms_sends: number;
  expires_at: string;
};

const cookieName = "__Host-tekoto_verify";

export function normalizeEmail(value: unknown): string {
  const email = String(value || "").trim().toLowerCase().slice(0, 254);
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) return "";
  const [local, domain] = email.split("@");
  const labels = domain.split(".");
  if (!local || local.length > 64 || labels.some(label => !label || label.length > 63 || label.startsWith("-") || label.endsWith("-"))) return "";
  if (labels.at(-1)!.length < 2 || /^\d+$/.test(labels.at(-1)!)) return "";
  // Catch obvious placeholders without claiming we can prove mailbox ownership.
  if (["a@a.com", "test@test.com", "example@example.com", "name@example.com", "abc@abc.com"].includes(email)) return "";
  if (["example.com", "example.org", "example.net", "test.com", "invalid", "localhost"].includes(domain)) return "";
  return email;
}

export function normalizePhone(value: unknown): string {
  const phone = String(value || "").replace(/[\s().-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) return "";
  const digits = phone.slice(1);
  if (/(\d)\1{6,}/.test(digits) || "0123456789".includes(digits) || "9876543210".includes(digits)) return "";
  // The UK field is explicitly a mobile number. Other countries keep a broad E.164 check.
  if (phone.startsWith("+44") && !/^\+447\d{9}$/.test(phone)) return "";
  return phone;
}

export function verificationId(request: Request): string | null {
  const part = request.headers.get("cookie")?.split(";").map(x => x.trim())
    .find(x => x.startsWith(cookieName + "="));
  const id = part?.slice(cookieName.length + 1) || "";
  return /^[0-9a-f-]{36}$/.test(id) ? id : null;
}

export function cookieHeader(id: string): string {
  return `${cookieName}=${id}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=1800`;
}

export async function verificationRecord(request: Request): Promise<VerificationRecord | null> {
  const id = verificationId(request);
  if (!id) return null;
  const row = await db().prepare("SELECT * FROM contact_verifications WHERE id = ?")
    .bind(id).first<VerificationRecord>();
  return row && Date.parse(row.expires_at) > Date.now() ? row : null;
}

// The legacy column records an exact double-entry match, not mailbox ownership.
export function contactMatched(row: VerificationRecord | null, email: string, phone: string): boolean {
  return !!row && row.email === email && row.phone === phone &&
    !!row.email_verified_at && !!normalizePhone(phone);
}

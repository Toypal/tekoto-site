import { env } from "cloudflare:workers";
import { db } from "./checkout";
import { normalizeEmail } from "./verification";

const cookieName = "__Host-tekoto_customer";
const pendingEmailCookieName = "__Host-tekoto_login_email";
const encoder = new TextEncoder();

async function hex(bytes: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function digest(value: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

async function codeHash(email: string, code: string): Promise<string> {
  // This secret is already server-only and shared only with the restricted mail sender.
  if (!env.TEKOTO_MAIL_WEBHOOK_SECRET) throw new Error("Customer email sign-in is unavailable");
  const key = await crypto.subtle.importKey("raw", encoder.encode(env.TEKOTO_MAIL_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(`${email}:${code}`)));
}

function randomCode(): string {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return String(array[0] % 1_000_000).padStart(6, "0");
}

export function customerCookie(token: string): string {
  return `${cookieName}=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800`;
}

export function clearCustomerCookie(): string {
  return `${cookieName}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function pendingCustomerEmailCookie(email: string): string {
  return `${pendingEmailCookieName}=${encodeURIComponent(email)}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600`;
}

export function clearPendingCustomerEmailCookie(): string {
  return `${pendingEmailCookieName}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function pendingCustomerEmail(headers: Headers): string | null {
  const stored = headers.get("cookie")?.split(";").map(part => part.trim())
    .find(part => part.startsWith(pendingEmailCookieName + "="))?.slice(pendingEmailCookieName.length + 1);
  if (!stored || stored.length > 1000) return null;
  try { return normalizeEmail(decodeURIComponent(stored)); } catch { return null; }
}

export function requestIsSameOrigin(request: Request): boolean {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export async function customerLoginLink(loginId: string): Promise<{ email: string; expired: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/.test(loginId)) return null;
  const row = await db().prepare("SELECT email, expires_at FROM customer_login_challenges WHERE login_id = ?")
    .bind(loginId).first<{email:string;expires_at:string}>();
  return row ? { email: row.email, expired: Date.parse(row.expires_at) <= Date.now() } : null;
}

export async function ownerJourneyPreview(email: string): Promise<boolean> {
  if (email !== "heartoidapp@gmail.com") return false;
  const record = await db().prepare(`SELECT 1 AS found FROM checkout_attempts
    WHERE lower(customer_email) = ? AND mode IN ('live_test_refunded', 'live_test_refund_review') LIMIT 1`)
    .bind(email).first();
  return !!record;
}

export async function sendCustomerCode(rawEmail: string): Promise<"accepted" | "unavailable"> {
  const email = normalizeEmail(rawEmail);
  if (!email) return "accepted";
  const now = new Date();
  const existing = await db().prepare("SELECT sent_at, sends, window_started_at FROM customer_login_challenges WHERE email = ?")
    .bind(email).first<{sent_at:string;sends:number;window_started_at:string}>();
  // Silent, account-agnostic throttling prevents both enumeration and mailbox flooding.
  if (existing && Date.now() - Date.parse(existing.sent_at) < 60_000) return "accepted";
  if (existing && Date.now() - Date.parse(existing.window_started_at) < 3_600_000 && existing.sends >= 5) return "accepted";
  const paid = await db().prepare(`SELECT 1 AS found FROM live_queue_entries q JOIN checkout_attempts a ON a.id = q.attempt_id
    WHERE lower(a.customer_email) = ? AND a.mode = 'live' LIMIT 1`).bind(email).first();
  if (!paid && !await ownerJourneyPreview(email)) return "accepted";
  if (!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET) return "unavailable";
  const code = randomCode();
  const loginId = crypto.randomUUID();
  const hash = await codeHash(email, code);
  const windowStartedAt = existing && Date.now() - Date.parse(existing.window_started_at) < 3_600_000 ? existing.window_started_at : now.toISOString();
  const sends = windowStartedAt === existing?.window_started_at ? existing.sends + 1 : 1;
  const expiresAt = new Date(now.getTime() + 10 * 60_000).toISOString();
  await db().prepare(`INSERT INTO customer_login_challenges (email, login_id, code_hash, expires_at, sent_at, attempts, sends, window_started_at)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?) ON CONFLICT(email) DO UPDATE SET login_id=excluded.login_id, code_hash=excluded.code_hash,
    expires_at=excluded.expires_at, sent_at=excluded.sent_at, attempts=0, sends=excluded.sends,
    window_started_at=excluded.window_started_at`)
    .bind(email, loginId, hash, expiresAt, now.toISOString(), sends, windowStartedAt).run();
  try {
    const response = await fetch(env.TEKOTO_MAIL_WEBHOOK_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "customer_login_code", secret: env.TEKOTO_MAIL_WEBHOOK_SECRET, recipient: email, code, loginId }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok || (await response.text()).trim() !== "sent") throw new Error("Mail sender rejected code");
    return "accepted";
  } catch {
    await db().prepare("DELETE FROM customer_login_challenges WHERE email = ? AND code_hash = ?").bind(email, hash).run();
    console.error("TekoTo customer login email could not be delivered");
    return "unavailable";
  }
}

export async function exchangeCustomerCode(rawEmail: string, code: string, loginId = ""): Promise<string | null> {
  const email = normalizeEmail(rawEmail);
  if (!email || !/^\d{6}$/.test(code)) return null;
  const row = await db().prepare(`UPDATE customer_login_challenges SET attempts = attempts + 1
    WHERE email = ? AND attempts < 5 AND expires_at > ? AND (? = '' OR login_id = ?) RETURNING code_hash`)
    .bind(email, new Date().toISOString(), loginId, loginId).first<{code_hash:string}>();
  if (!row) return null;
  if (row.code_hash !== await codeHash(email, code)) return null;
  const consumed = await db().prepare("DELETE FROM customer_login_challenges WHERE email = ? AND code_hash = ?")
    .bind(email, row.code_hash).run();
  if (!consumed.meta.changes) return null;
  return createCustomerSession(email);
}

export async function customerEmail(request: Request): Promise<string | null> {
  const token = request.headers.get("cookie")?.split(";").map(part => part.trim())
    .find(part => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1) || "";
  if (!/^[0-9a-f-]{72}$/.test(token)) return null;
  const row = await db().prepare("SELECT email FROM customer_sessions WHERE token_hash = ? AND expires_at > ?")
    .bind(await digest(token), new Date().toISOString()).first<{email:string}>();
  return row?.email || null;
}

export async function revokeCustomerSession(request: Request): Promise<void> {
  const token = request.headers.get("cookie")?.split(";").map(part => part.trim())
    .find(part => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1) || "";
  if (/^[0-9a-f-]{72}$/.test(token)) await db().prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(await digest(token)).run();
}

export async function createCustomerSession(email:string):Promise<string>{
  const token = crypto.randomUUID() + crypto.randomUUID();
  await db().prepare("INSERT INTO customer_sessions (token_hash, email, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(await digest(token), email, new Date().toISOString(), new Date(Date.now() + 7 * 86400_000).toISOString()).run();
  return token;
}

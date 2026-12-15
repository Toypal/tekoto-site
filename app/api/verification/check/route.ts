import { db, json } from "../../../../lib/checkout";
import { cookieHeader, normalizeEmail, normalizePhone, verificationRecord } from "../../../../lib/verification";

export async function POST(request: Request) {
  let input: { email?: string; emailConfirm?: string; phone?: string };
  try { input = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const firstEntry = String(input.email || "").trim();
  const secondEntry = String(input.emailConfirm || "").trim();
  const email = normalizeEmail(firstEntry);
  const phone = normalizePhone(input.phone);
  if (!email || !phone) return json({ error: "Enter a valid email and international mobile number" }, 400);
  if (!secondEntry || firstEntry !== secondEntry)
    return json({ error: "The two email addresses must match exactly" }, 400);
  const previous = await verificationRecord(request);
  const id = previous?.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const expires = new Date(Date.now() + 30 * 60_000).toISOString();
  if (previous) {
    await db().prepare("UPDATE contact_verifications SET email = ?, phone = ?, email_verified_at = ?, expires_at = ? WHERE id = ?")
      .bind(email, phone, now, expires, id).run();
  } else {
    await db().prepare("INSERT INTO contact_verifications (id, email, phone, email_verified_at, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, email, phone, now, now, expires).run();
  }
  return Response.json({ matched: true }, {
    headers: { "Cache-Control": "no-store", "Set-Cookie": cookieHeader(id) },
  });
}

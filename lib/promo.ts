import { db } from "./checkout";

export const systemPricePence = 999500;
// The existing admin promotion remains the single enable/disable control.
export const februaryAutomaticPromoCode = "TEKOTO2000";
export const springPromoCode = "SPRING2000";
export const campaignPromoCode = (variant: unknown) => variant === "B" ? springPromoCode : februaryAutomaticPromoCode;
const holdMs = 4 * 60 * 60 * 1000;

export function normalizePromo(value: unknown): string {
  return String(value || "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 32);
}

export async function reservePromo(attemptId: string, value: string): Promise<boolean> {
  const code = normalizePromo(value);
  if (!code) return true;
  const now = new Date();
  const result = await db().prepare(`INSERT INTO promo_reservations
    (attempt_id, code, status, discount_pence, created_at, expires_at)
    SELECT ?, p.code, 'reserved', p.discount_pence, ?, ?
    FROM promo_settings p
    WHERE p.code = ? AND p.enabled = 1
      AND (p.max_redemptions IS NULL OR (SELECT COUNT(*) FROM promo_reservations r
        WHERE r.code = p.code AND (r.status = 'paid' OR (r.status = 'reserved' AND r.expires_at > ?))) < p.max_redemptions)`)
    .bind(attemptId, now.toISOString(), new Date(now.getTime() + holdMs).toISOString(), code, now.toISOString()).run();
  return !!result.meta.changes;
}

export async function cancelPromo(attemptId: string): Promise<void> {
  await db().prepare("UPDATE promo_reservations SET status = 'cancelled' WHERE attempt_id = ? AND status = 'reserved'")
    .bind(attemptId).run();
}

export async function finalizePromo(attemptId: string): Promise<void> {
  await db().prepare("UPDATE promo_reservations SET status = 'paid' WHERE attempt_id = ? AND status = 'reserved'")
    .bind(attemptId).run();
}

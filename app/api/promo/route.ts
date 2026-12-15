import { db, json } from "../../../lib/checkout";
import { campaignPromoCode, normalizePromo, systemPricePence } from "../../../lib/promo";


export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = ["batch","february-2027"].includes(params.get("automatic") || "")
    ? campaignPromoCode(params.get("variant"))
    : normalizePromo(params.get("code"));
  if (!code) return json({ valid: false }, 200);
  const now = new Date().toISOString();
  const promo = await db().prepare(`SELECT p.discount_pence, p.max_redemptions,
      (SELECT COUNT(*) FROM promo_reservations r WHERE r.code = p.code AND
        (r.status = 'paid' OR (r.status = 'reserved' AND r.expires_at > ?))) AS used
    FROM promo_settings p WHERE p.code = ? AND p.enabled = 1`)
    .bind(now, code).first<{discount_pence:number;max_redemptions:number|null;used:number}>();
  if (!promo || (promo.max_redemptions !== null && promo.used >= promo.max_redemptions)) return json({ valid: false }, 200);
  return json({ valid: true, code, discountPence: promo.discount_pence, systemPricePence: systemPricePence - promo.discount_pence }, 200);
}

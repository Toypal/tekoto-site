import { csrfOkay, owner } from "../../../../lib/admin";
import { db, json } from "../../../../lib/checkout";
import { normalizePromo, systemPricePence } from "../../../../lib/promo";

export async function POST(request: Request) {
  const user = await owner();
  if (!user) return json({ error: "Owner sign-in required" }, 403);
  if (!csrfOkay(request)) return json({ error: "Invalid request origin" }, 403);
  const form = await request.formData();
  const action = String(form.get("action") || "toggle");
  const code = normalizePromo(form.get("code"));
  const now = new Date().toISOString();

  if (action === "create") {
    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) return json({ error: "Use 3–32 letters, numbers, hyphens or underscores." }, 400);
    const discount = Number(String(form.get("discount_gbp") || "").trim());
    if (!Number.isFinite(discount) || Math.round(discount * 100) < 1 || Math.round(discount * 100) >= systemPricePence) return json({ error: "Enter a discount from £0.01 to less than £9,995." }, 400);
    const rawLimit = String(form.get("max_redemptions") || "").trim();
    const limit = rawLimit === "" ? null : Number(rawLimit);
    if (limit !== null && (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000000)) return json({ error: "Leave the limit blank or enter a whole number from 1 to 1,000,000." }, 400);
    try {
      await db().prepare("INSERT INTO promo_settings (code, enabled, discount_pence, max_redemptions, created_at, updated_at) VALUES (?, 1, ?, ?, ?, ?)")
        .bind(code, Math.round(discount * 100), limit, now, now).run();
    } catch {
      return json({ error: "That code already exists." }, 409);
    }
    return Response.redirect(new URL(`/admin?promo=created#promotions`, request.url), 303);
  }

  if (action === "toggle") {
    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) return json({ error: "Invalid promotion code" }, 400);
    const enabled = form.get("enabled") === "1" ? 1 : form.get("enabled") === "0" ? 0 : null;
    if (enabled === null) return json({ error: "Invalid setting" }, 400);
    const result = await db().prepare("UPDATE promo_settings SET enabled = ?, updated_at = ? WHERE code = ?")
      .bind(enabled, now, code).run();
    if (!result.meta.changes) return json({ error: "Promotion not found" }, 404);
    return Response.redirect(new URL(`/admin?promo=${enabled ? "open" : "closed"}#promotions`, request.url), 303);
  }
  return json({ error: "Unknown promotion action" }, 400);
}

import {account,payments} from '../../../../lib/reservation-account';
import { env } from "cloudflare:workers";
import { audit, csrfOkay, owner } from "../../../../lib/admin";
import { db, json, paypalLiveToken } from "../../../../lib/checkout";
import { sendOwnerAlert } from "../../../../lib/owner-alert";

type PaidRow = { queue_number: number; provider: "stripe" | "paypal"; provider_payment_id: string; first_paid_at: string | null; refund_status: string | null; refund_requested_at: string | null };
const stages = new Set(["queued", "invited", "deferred", "order_paid", "preparing", "shipped", "uk_ready", "handed_over"]);
const nullableDate = (value: FormDataEntryValue | null) => {
  const s = String(value || "").trim();
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};

export async function POST(request: Request) {
  const user = await owner();
  if (!user) return json({ error: "Owner sign-in required" }, 403);
  if (!csrfOkay(request)) return json({ error: "Invalid request origin" }, 403);
  const form = await request.formData();
  const queue = Number(form.get("queue"));
  const action = String(form.get("action") || "");
  if (!Number.isSafeInteger(queue) || queue < 13) return json({ error: "Invalid queue number" }, 400);
  const row = await db().prepare(`SELECT q.queue_number, q.provider, q.provider_payment_id,
    s.first_paid_at, s.refund_status, s.refund_requested_at FROM live_queue_entries q
    LEFT JOIN live_queue_admin s ON s.queue_number = q.queue_number WHERE q.queue_number = ?`).bind(queue).first<PaidRow>();
  if (!row) return json({ error: "Live queue record not found" }, 404);
  const reservation=await account(queue);
  if(reservation&&(action==='update'||reservation.state.acceptedAt||(await payments(queue)).some(p=>['creating','open','paid'].includes(p.status))))return json({error:'Use the reservation record. Product cancellation and refunds need individual review.'},409);
  const now = new Date().toISOString();
  if (action === "update") {
    const order=await db().prepare("SELECT 1 AS issued FROM order_workflows WHERE queue_number=? AND json_extract(state_json,'$.offerAt') IS NOT NULL").bind(queue).first();
    if(order)return json({error:"Manage this issued offer and its verified payments in the customer record."},409);
    const stage = String(form.get("stage") || "");
    if (!stages.has(stage)) return json({ error: "Invalid stage" }, 400);
    const dates = ["invited_at", "offer_due_at", "first_paid_at", "second_due_at", "second_paid_at", "final_due_at", "final_paid_at"] as const;
    const values = dates.map(key => nullableDate(form.get(key)));
    const estimate = String(form.get("delivery_estimate") || "").trim().slice(0, 180) || null;
    await db().prepare(`INSERT INTO live_queue_admin (queue_number, stage, invited_at, offer_due_at, first_paid_at, second_due_at,
      second_paid_at, final_due_at, final_paid_at, delivery_estimate, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(queue_number) DO UPDATE SET stage=excluded.stage, invited_at=excluded.invited_at,
      offer_due_at=excluded.offer_due_at, first_paid_at=excluded.first_paid_at,
      second_due_at=excluded.second_due_at, second_paid_at=excluded.second_paid_at,
      final_due_at=excluded.final_due_at, final_paid_at=excluded.final_paid_at,
      delivery_estimate=excluded.delivery_estimate, updated_at=excluded.updated_at`)
      .bind(queue, stage, ...values, estimate, now).run();
    await audit(queue, user.email, "stage_update", { stage, dates: values, estimate });
    await sendOwnerAlert({
      event: "stage_updated", queue, stage,
      dates: Object.fromEntries(dates.map((key, index) => [key, values[index]])),
      estimate,
    });
    return Response.redirect(new URL(`/admin?updated=${queue}#queue-${queue}`, request.url), 303);
  }
  if (action === "refund-request") {
    if (row.first_paid_at || row.refund_status) return json({ error: "Refund needs individual review" }, 409);
    await db().prepare("INSERT INTO live_queue_admin (queue_number, refund_requested_at, updated_at) VALUES (?, ?, ?) ON CONFLICT(queue_number) DO UPDATE SET refund_requested_at=excluded.refund_requested_at, updated_at=excluded.updated_at")
      .bind(queue, now, now).run();
    await audit(queue, user.email, "refund_request_recorded", {});
    return Response.redirect(new URL(`/admin?requested=${queue}#queue-${queue}`, request.url), 303);
  }
  if (action !== "refund") return json({ error: "Unknown action" }, 400);
  if (String(form.get("confirm_queue") || "").trim() !== String(queue)) return json({ error: "Type the queue number to confirm" }, 400);
  if (!row.refund_requested_at || row.first_paid_at || row.refund_status) return json({ error: "Refund is not eligible for this action" }, 409);
  const claim = await db().prepare("UPDATE live_queue_admin SET refund_status = 'processing', updated_at = ? WHERE queue_number = ? AND refund_status IS NULL AND first_paid_at IS NULL")
    .bind(now, queue).run();
  if (!claim.meta.changes) return json({ error: "Refund already processing or completed" }, 409);
  await audit(queue, user.email, "refund_submitted", { provider: row.provider, amount: "GBP 99.00" });
  try {
    let refundId: string;
    let status: string;
    if (row.provider === "stripe") {
      if (!env.STRIPE_LIVE_SECRET_KEY?.startsWith("rk_live_")) throw new Error("Stripe refund key unavailable");
      const body = new URLSearchParams({ payment_intent: row.provider_payment_id, reason: "requested_by_customer" });
      const response = await fetch("https://api.stripe.com/v1/refunds", {
        method: "POST", headers: { Authorization: `Bearer ${env.STRIPE_LIVE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `tekoto-queue-${queue}-refund` }, body,
      });
      const data = await response.json() as { id?: string; status?: string };
      if (!response.ok || !data.id) throw new Error("Stripe did not confirm the refund; check its dashboard");
      refundId = data.id; status = data.status || "pending";
    } else {
      const token = await paypalLiveToken();
      const response = await fetch(`https://api-m.paypal.com/v2/payments/captures/${encodeURIComponent(row.provider_payment_id)}/refund`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "PayPal-Request-Id": `tekoto-queue-${queue}-refund`, Prefer: "return=representation" }, body: "{}",
      });
      const data = await response.json() as { id?: string; status?: string };
      if (!response.ok || !data.id) throw new Error("PayPal did not confirm the refund; check its dashboard");
      refundId = data.id; status = data.status || "PENDING";
    }
    await db().prepare("UPDATE live_queue_admin SET refund_provider_id = ?, refund_status = ?, stage = 'refunded', updated_at = ? WHERE queue_number = ?")
      .bind(refundId, status, new Date().toISOString(), queue).run();
    await audit(queue, user.email, "refund_provider_response", { provider: row.provider, refundId, status });
    return Response.redirect(new URL(`/admin?refunded=${queue}#queue-${queue}`, request.url), 303);
  } catch {
    await db().prepare("UPDATE live_queue_admin SET refund_status = 'review_required', updated_at = ? WHERE queue_number = ?")
      .bind(new Date().toISOString(), queue).run();
    await audit(queue, user.email, "refund_needs_reconciliation", { provider: row.provider });
    return Response.redirect(new URL(`/admin?refund_review=${queue}#queue-${queue}`, request.url), 303);
  }
}

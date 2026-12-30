import {ensureAccount,reservationEmailPayload} from './reservation-account';
import {saveReservationWindow} from './reservation-offer';
import { env } from "cloudflare:workers";
import { sendMetaQueuePurchase } from "./meta";
import { readOrderNow } from "./order-now";
import { sendOwnerAlert } from "./owner-alert";
import { ensureCustomerConfirmation } from "./customer-confirmation";
import {ensureGoogleQueuePurchase} from './google-purchase';
import {scheduleOpenaiPurchase} from './openai-ads';
import {safeFunnelSignal} from './email-funnel';

export type Provider = "stripe" | "paypal";
export const queuePricePence = 9900;

export function db(): D1Database {
  if (!env.DB) throw new Error("Queue database is not configured");
  return env.DB;
}

export function configured(provider: Provider): boolean {
  if (provider === "stripe") return !!env.STRIPE_SECRET_KEY?.startsWith("sk_test_");
  return !!env.PAYPAL_CLIENT_ID && !!env.PAYPAL_CLIENT_SECRET;
}

export function liveConfigured(provider: Provider): boolean {
  if (provider === "stripe") return !!env.STRIPE_LIVE_SECRET_KEY?.startsWith("rk_live_");
  return !!env.PAYPAL_LIVE_CLIENT_ID && !!env.PAYPAL_LIVE_CLIENT_SECRET;
}

export async function paypalLiveToken(): Promise<string> {
  if (!liveConfigured("paypal")) throw new Error("PayPal live account is not configured");
  const credentials = btoa(`${env.PAYPAL_LIVE_CLIENT_ID}:${env.PAYPAL_LIVE_CLIENT_SECRET}`);
  const response = await fetch("https://api-m.paypal.com/v1/oauth2/token", {
    method: "POST", headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const data = await response.json() as { access_token?: string };
  if (!response.ok || !data.access_token) throw new Error("PayPal live authorization failed");
  return data.access_token;
}

export async function allocateLive(attemptId: string, provider: Provider, paymentId: string, paidAt?:string): Promise<number> {
  const database = db();
  const attempt = await database.prepare("SELECT id, customer_name, customer_email, selection_json FROM checkout_attempts WHERE id = ? AND provider = ? AND mode = 'live'").bind(attemptId, provider).first<{id:string;customer_name:string;customer_email:string;selection_json:string}>();
  if (!attempt) throw new Error("Unknown live checkout attempt");
  const existing = await database.prepare("SELECT queue_number FROM live_queue_entries WHERE attempt_id = ?").bind(attemptId).first<{queue_number:number}>();
  if (existing) {
    await saveReservationWindow(attemptId);await ensureAccount(existing.queue_number,attemptId);
    try{await ensureGoogleQueuePurchase(attemptId);}catch{console.error('Tekoto Google Purchase delivery needs review',attemptId);}
    await database.prepare("UPDATE promo_reservations SET status = 'paid' WHERE attempt_id = ? AND status = 'reserved'").bind(attemptId).run();
    const paid = await database.prepare("SELECT paid_at FROM live_queue_entries WHERE queue_number = ?").bind(existing.queue_number).first<{paid_at:string}>();
    await saveReservationWindow(attemptId);
    await ensureAccount(existing.queue_number,attemptId);
    await ensureCustomerConfirmation(existing.queue_number, attemptId, attempt.customer_email);
    await safeFunnelSignal('reservation_paid',attemptId,attempt.customer_email,attempt.customer_name,await reservationEmailPayload(existing.queue_number));
    return existing.queue_number;
  }
  for (let tries = 0; tries < 8; tries++) {
    await database.prepare(`INSERT INTO live_queue_entries (queue_number, attempt_id, provider, provider_payment_id, paid_at)
      SELECT COALESCE(MAX(queue_number), 12) + 1, ?, ?, ?, ? FROM live_queue_entries WHERE true
      ON CONFLICT DO NOTHING`).bind(attemptId, provider, paymentId, paidAt&&Number.isFinite(Date.parse(paidAt))&&Date.parse(paidAt)<=Date.now()+60000?paidAt:new Date().toISOString()).run();
    const entry = await database.prepare("SELECT queue_number, paid_at FROM live_queue_entries WHERE attempt_id = ?").bind(attemptId).first<{queue_number:number;paid_at:string}>();
    if (entry) {
      await saveReservationWindow(attemptId);await ensureAccount(entry.queue_number,attemptId);
      scheduleOpenaiPurchase(attempt.selection_json,attempt.customer_email,entry.paid_at);
      try{await ensureGoogleQueuePurchase(attemptId);}catch{console.error('Tekoto Google Purchase delivery needs review',attemptId);}
      await database.prepare("UPDATE promo_reservations SET status = 'paid' WHERE attempt_id = ? AND status = 'reserved'").bind(attemptId).run();
      await database.prepare("INSERT INTO live_queue_admin (queue_number, updated_at) VALUES (?, ?) ON CONFLICT DO NOTHING")
        .bind(entry.queue_number, new Date().toISOString()).run();
      let consent = false, userAgent = "", campaignVariant = "A", paidPounds = 99;
      try { const selection = JSON.parse(attempt.selection_json); consent = selection?.marketingConsent === true; userAgent = String(selection?.userAgent || ""); campaignVariant = selection?.campaignVariant === "B" ? "B" : "A"; const on = readOrderNow(selection); if (on?.amountPence) paidPounds = on.amountPence / 100; } catch {}
      let metaStatus='not_sent',metaDetail='No advertising consent; no event sent';
      try{const received=await sendMetaQueuePurchase(attemptId,attempt.customer_email,consent,userAgent,false,campaignVariant,paidPounds);metaStatus=received===1?'accepted':consent?'not_configured':'consent_denied';metaDetail=received===1?'Meta events_received=1':consent?'Dataset or token is missing':'No advertising consent; no event sent';}
      catch(error){metaStatus='review_required';metaDetail=error instanceof Error?error.message:'Unknown transport error';console.error('Tekoto Meta Purchase delivery failed',{attemptId,message:metaDetail});}
      await database.prepare("INSERT INTO tracking_deliveries(id,attempt_id,provider,status,detail,updated_at) VALUES(?,?,'meta',?,?,?) ON CONFLICT DO NOTHING").bind(`meta-${attemptId}`,attemptId,metaStatus,metaDetail,new Date().toISOString()).run();
      let selection: Record<string, unknown> = {};
      try { selection = JSON.parse(attempt.selection_json) as Record<string, unknown>; } catch {}
      const van = selection.van && typeof selection.van === "object" ? selection.van as Record<string, unknown> : {};
      const contact = await database.prepare("SELECT customer_name, customer_phone FROM checkout_attempts WHERE id = ?")
        .bind(attemptId).first<{customer_name:string;customer_phone:string|null}>();
      const alertSent = await sendOwnerAlert({
        event: "queue_paid", queue: entry.queue_number,
        name: contact?.customer_name || "", email: attempt.customer_email,
        phone: contact?.customer_phone,
        van: [van.make, van.model, van.body].filter(Boolean).join(" "),
        delivery: String(selection.delivery || ""),
        provider, paidAt: new Date().toISOString(),
      });
      if (!alertSent) console.error("TekoTo owner must review missing queue alert", entry.queue_number);
      await saveReservationWindow(attemptId);
      await ensureAccount(entry.queue_number,attemptId);
      await ensureCustomerConfirmation(entry.queue_number, attemptId, attempt.customer_email);
      await safeFunnelSignal('reservation_paid',attemptId,attempt.customer_email,attempt.customer_name,await reservationEmailPayload(entry.queue_number));
      return entry.queue_number;
    }
  }
  throw new Error("Payment was verified but allocation needs manual support");
}

export async function paypalToken(): Promise<string> {
  if (!configured("paypal")) throw new Error("PayPal sandbox is not configured");
  const credentials = btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`);
  const response = await fetch("https://api-m.sandbox.paypal.com/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!response.ok) throw new Error("PayPal sandbox authorization failed");
  const data = await response.json() as { access_token?: string };
  if (!data.access_token) throw new Error("PayPal sandbox token missing");
  return data.access_token;
}

export async function allocation(attemptId: string, provider: Provider, paymentId: string): Promise<number> {
  const database = db();
  const attempt = await database.prepare("SELECT id FROM checkout_attempts WHERE id = ? AND provider = ?").bind(attemptId, provider).first();
  if (!attempt) throw new Error("Unknown checkout attempt");
  await database.prepare(`INSERT INTO queue_entries (queue_number, attempt_id, provider, provider_payment_id, paid_at)
    SELECT COALESCE(MAX(queue_number), 12) + 1, ?, ?, ?, ? FROM queue_entries WHERE true
    ON CONFLICT DO NOTHING`).bind(attemptId, provider, paymentId, new Date().toISOString()).run();
  const entry = await database.prepare("SELECT queue_number FROM queue_entries WHERE attempt_id = ?").bind(attemptId).first<{ queue_number: number }>();
  if (!entry) throw new Error("Payment verified but queue allocation requires support");
  return entry.queue_number;
}

export async function recordLiveTest(attemptId: string, provider: Provider, paymentId: string): Promise<void> {
  const attempt = await db().prepare("SELECT customer_email, selection_json FROM checkout_attempts WHERE id=? AND provider=? AND mode LIKE 'live_test_%'")
    .bind(attemptId, provider).first<{customer_email:string;selection_json:string}>();
  if (!attempt) throw new Error("Unknown owner-only payment test");
  await allocation(attemptId, provider, paymentId);
  try {
    const selection = JSON.parse(attempt.selection_json);
    await sendMetaQueuePurchase(attemptId, attempt.customer_email, selection.marketingConsent === true, String(selection.userAgent || ""), true);
  } catch (error) {
    console.error("TekoTo test conversion delivery failed", error instanceof Error ? error.message : "unknown error");
  }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

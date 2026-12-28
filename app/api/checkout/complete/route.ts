import {readOrderNow} from "../../../../lib/order-now";
import {saveReservationWindow} from '../../../../lib/reservation-offer';
import {ensureAccount} from '../../../../lib/reservation-account';
import {ensureCustomerConfirmation} from '../../../../lib/customer-confirmation';
import { env } from "cloudflare:workers";
import { allocateLive, recordLiveTest, liveConfigured, db, json, paypalLiveToken, type Provider } from "../../../../lib/checkout";
import { queueReference,ensureCustomerNextSteps } from "../../../../lib/customer-confirmation";
import { recordedQueueCohort } from "../../../../lib/queue-cohort";
import {ensureGoogleQueuePurchase} from '../../../../lib/google-purchase';

type Attempt = { id: string; provider: Provider; provider_reference: string; mode: string; selection_json: string; customer_email:string };

async function confirmedOffer(attemptId: string) {
  const attempt=await db().prepare("SELECT selection_json FROM checkout_attempts WHERE id = ?").bind(attemptId).first<{selection_json:string}>();
  let campaignVariant="A";
  try { campaignVariant=JSON.parse(attempt?.selection_json||"{}").campaignVariant==="B"?"B":"A"; } catch {}
  const promo = await db().prepare("SELECT code, discount_pence FROM promo_reservations WHERE attempt_id = ? AND status = 'paid'")
    .bind(attemptId).first<{code:string;discount_pence:number}>();
  let selection:Record<string,unknown>={};try{selection=JSON.parse(attempt?.selection_json||'{}');}catch{}
  const google=await db().prepare("SELECT status FROM tracking_deliveries WHERE id=? AND provider='google'").bind(`google-${attemptId}`).first<{status:string}>();
  return {...(selection.reservationOfferVersion?{reservationOfferVersion:selection.reservationOfferVersion,plan:selection.reservationPlan||'batch',termsVersion:selection.reservationOfferVersion,verified:true,amount:9900,currency:"GBP",systemPricePence:799500,paidAt:selection.reservationPaidAt,deliveryWindow:selection.reservationDeliveryWindow,paymentSchedule:selection.reservationPaymentSchedule}:{}),campaignVariant,...(typeof selection.openaiOrderId==='string'?{openaiOrderId:selection.openaiOrderId}:{}),googlePurchaseManaged:['transport_accepted','report_verified'].includes(google?.status||'')||(!!env.GA4_API_SECRET&&selection.analyticsConsent===true&&!!(selection.googleMeasurement as {clientId?:string})?.clientId),...(promo ? { promoCode: promo.code, systemPricePence: 999500 - promo.discount_pence } : {})};
}

async function confirmationStatus(queue: number) {
  const row = await db().prepare("SELECT status FROM queue_confirmation_emails WHERE queue_number = ?")
    .bind(queue).first<{status:string}>();
  return row?.status || "not_attempted";
}

export async function POST(request: Request) {
  let input: { provider?: Provider; attempt?: string; sessionId?: string; token?: string };
  try { input = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
  if (!input.attempt || !/^[0-9a-f-]{36}$/.test(input.attempt) || (input.provider !== "stripe" && input.provider !== "paypal")) return json({ error: "Invalid checkout reference" }, 400);
  const attempt = await db().prepare("SELECT id, provider, provider_reference, mode, selection_json, customer_email FROM checkout_attempts WHERE id = ? AND provider = ? AND mode IN ('live','live_test_1gbp','live_test_refund_processing','live_test_refunded','live_test_refund_review')")
    .bind(input.attempt, input.provider).first<Attempt>();
  if (!attempt?.provider_reference) return json({ error: "Checkout was not found" }, 404);
  const isTest = attempt.mode.startsWith("live_test_");
  const queueCohort = recordedQueueCohort(attempt.selection_json);
  const existing = await db().prepare(`SELECT queue_number FROM ${isTest ? "queue_entries" : "live_queue_entries"} WHERE attempt_id = ?`).bind(attempt.id).first<{queue_number:number}>();
  if (existing) {
    if(!isTest){await saveReservationWindow(attempt.id);await ensureAccount(existing.queue_number,attempt.id);await ensureCustomerConfirmation(existing.queue_number,attempt.id,attempt.customer_email);}
    if(!isTest){try{await ensureGoogleQueuePurchase(attempt.id);}catch{console.error('Tekoto Google Purchase delivery needs review',attempt.id);}}
    if(!isTest){try{await ensureCustomerNextSteps(existing.queue_number,attempt.id,attempt.customer_email);}catch{console.error('Tekoto next-steps email needs review',existing.queue_number);}}
    return json(isTest ? { testPayment: true, verified: true } : { queueNumber: existing.queue_number, reference: queueReference(existing.queue_number, attempt.id), sandbox: false, queueCohort, confirmationStatus: await confirmationStatus(existing.queue_number), ...await confirmedOffer(attempt.id), paidPence: (()=>{try{return readOrderNow(JSON.parse(attempt.selection_json))?.amountPence}catch{return undefined}})() });
  }
  if (!liveConfigured(attempt.provider)) return json({ error: "Payment provider is not configured" }, 503);
  try {
    let paymentId: string;let paidAt:string|undefined;
    if (attempt.provider === "stripe") {
      if (input.sessionId !== attempt.provider_reference) return json({ error: "Checkout session mismatch" }, 400);
      const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(attempt.provider_reference)}`, {
        headers: { Authorization: `Bearer ${env.STRIPE_LIVE_SECRET_KEY}` },
      });
      const data = await response.json() as { payment_status?: string; amount_total?: number; currency?: string; client_reference_id?: string; payment_intent?: string };
      let chosen:Record<string,unknown>={};try{chosen=JSON.parse(attempt.selection_json)}catch{}
      const expected=isTest?100:(readOrderNow(chosen)?.amountPence??9900);
      if (!response.ok || data.amount_total !== expected || data.currency !== "gbp" || data.client_reference_id !== attempt.id) {
        return json({ error: "Stripe payment has not been verified" }, 409);
      }
      if (data.payment_status === "unpaid") return json({ pending: true }, 202);
      if (data.payment_status !== "paid" || !data.payment_intent) return json({ error: "Stripe payment has not been verified" }, 409);
      let selected:Record<string,unknown>={};try{selected=JSON.parse(attempt.selection_json)}catch{}
      // New Stripe reservations are allocated by the signed webhook, whose event time anchors every due date.
      if(selected.reservationOfferVersion)return json({pending:true},202);
      paymentId = data.payment_intent;
    } else {
      if (input.token !== attempt.provider_reference) return json({ error: "PayPal order mismatch" }, 400);
      const bearer = await paypalLiveToken();
      await fetch(`https://api-m.paypal.com/v2/checkout/orders/${encodeURIComponent(attempt.provider_reference)}/capture`, {
        method: "POST", headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json", "PayPal-Request-Id": attempt.id }, body: "{}",
      });
      // PayPal can return a capture response before its order representation is fully populated.
      // Read the final order in either case, including when capture reports already completed.
      const lookup = await fetch(`https://api-m.paypal.com/v2/checkout/orders/${encodeURIComponent(attempt.provider_reference)}`, { headers: { Authorization: `Bearer ${bearer}` } });
      if (!lookup.ok) return json({ error: "PayPal payment has not been verified" }, 409);
      const data = await lookup.json() as { status?: string; purchase_units?: { custom_id?: string; payments?: { captures?: { create_time?:string; id?: string; status?: string; amount?: { currency_code?: string; value?: string } }[] } }[] };
      const unit = data.purchase_units?.[0];
      const capture = unit?.payments?.captures?.find(c => c.status === "COMPLETED");
      if (data.status !== "COMPLETED" || unit?.custom_id !== attempt.id || capture?.amount?.currency_code !== "GBP" || capture.amount.value !== (isTest ? "1.00" : "99.00") || !capture.id) {
        return json({ error: "PayPal payment has not been verified" }, 409);
      }
      paymentId = capture.id;paidAt=capture.create_time;
    }
    if (isTest) {
      await recordLiveTest(attempt.id, attempt.provider, paymentId);
      return json({ testPayment: true, verified: true });
    }
    const queueNumber = await allocateLive(attempt.id, attempt.provider, paymentId,paidAt);
    return json({ queueNumber, reference: queueReference(queueNumber, attempt.id), sandbox: false, queueCohort, confirmationStatus: await confirmationStatus(queueNumber), ...await confirmedOffer(attempt.id), paidPence: (()=>{try{return readOrderNow(JSON.parse(attempt.selection_json))?.amountPence}catch{return undefined}})() });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Payment verification failed" }, 502);
  }
}

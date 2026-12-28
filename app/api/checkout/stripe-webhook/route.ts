import {recordReservationPayment} from '../../../../lib/reservation-payment';
import { env } from "cloudflare:workers";
import { allocateLive, recordLiveTest, db, json } from "../../../../lib/checkout";
import { recordProductPayment } from "../../../../lib/product-payment";
import {readOrderNow,finalizeOrderNow} from "../../../../lib/order-now";

type StripeEvent = { created?:number; type?: string; data?: { object?: {
  id?: string; payment_status?: string; amount_total?: number; currency?: string;
  client_reference_id?: string; payment_intent?: string;
} } };

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
}

async function validSignature(payload: string, header: string, secret: string): Promise<boolean> {
  const entries = header.split(",").map(part => part.trim().split("="));
  const timestamp = entries.find(([key]) => key === "t")?.[1];
  const signatures = entries.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length || Math.abs(Date.now()/1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${payload}`)));
  return signatures.some(candidate => {
    if (!candidate || candidate.length !== expected.length || !/^[0-9a-f]+$/i.test(candidate)) return false;
    let mismatch = 0;
    for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ candidate.toLowerCase().charCodeAt(i);
    return mismatch === 0;
  });
}

export async function POST(request: Request) {
  const secret = env.STRIPE_LIVE_WEBHOOK_SECRET;
  if (!secret?.startsWith("whsec_")) return json({ error: "Webhook unavailable" }, 503);
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  if (!await validSignature(payload, signature, secret)) return json({ error: "Invalid signature" }, 400);
  let event: StripeEvent;
  try { event = JSON.parse(payload); } catch { return json({ error: "Invalid event" }, 400); }
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") return json({ received: true });
  const session = event.data?.object;
  if(session?.client_reference_id?.startsWith('tekoto-reservation:')){try{await recordReservationPayment(session,event.created?event.created*1000:undefined);return json({received:true,productPayment:true});}catch{return json({error:'Reservation payment needs reconciliation'},500)}}
  if(session?.client_reference_id?.startsWith('tekoto-order:')){
    try{await recordProductPayment(session);return json({received:true,productPayment:true});}
    catch{return json({error:'Product payment needs reconciliation'},500);}
  }
  const attemptId = session?.client_reference_id;
  if (!attemptId || !session?.id || !session.payment_intent || session.payment_status !== "paid" || session.currency !== "gbp") return json({ error: "Session does not match a TekoTo payment" }, 400);
  const attempt = await db().prepare("SELECT id, mode, selection_json FROM checkout_attempts WHERE id = ? AND provider = 'stripe' AND provider_reference = ? AND mode IN ('live','live_test_1gbp','live_test_refund_processing','live_test_refunded','live_test_refund_review')")
    .bind(attemptId, session.id).first<{id:string;mode:string;selection_json:string}>();
  if (!attempt) return json({ error: "Unknown checkout" }, 404);
  let picked:Record<string,unknown>={};try{picked=JSON.parse(attempt.selection_json)}catch{}
  const orderNow=attempt.mode==='live'?readOrderNow(picked):null;
  if(orderNow){
    if(session.amount_total!==orderNow.amountPence)return json({error:"Order amount mismatch"},400);
    const queueNumber=await allocateLive(attemptId,"stripe",session.payment_intent,event.created?new Date(event.created*1000).toISOString():undefined);
    try{await finalizeOrderNow(queueNumber,attemptId,session);}catch(e){console.error('Tekoto order-now first payment needs review',queueNumber,e instanceof Error?e.message:e);return json({error:'Order payment needs reconciliation'},500);}
    return json({received:true,queueNumber,orderNow:true});
  }
  if(![100,9900].includes(session.amount_total ?? -1))return json({ error: "Session does not match a TekoTo payment" }, 400);
  if (attempt.mode.startsWith("live_test_")) {
    if (session.amount_total !== 100) return json({ error: "Test amount mismatch" }, 400);
    await recordLiveTest(attemptId, "stripe", session.payment_intent);
    return json({ received: true, testPayment: true });
  }
  if (session.amount_total !== 9900) return json({ error: "Queue amount mismatch" }, 400);
  const queueNumber = await allocateLive(attemptId, "stripe", session.payment_intent,event.created?new Date(event.created*1000).toISOString():undefined);
  return json({ received: true, queueNumber });
}

import {reservationVersion,reservationTermsFor,reservationPrice,fitReservation} from '../../../../lib/reservation-offer';
import { env } from "cloudflare:workers";
import { liveConfigured, db, json, paypalLiveToken, type Provider } from "../../../../lib/checkout";
import { contactMatched, normalizeEmail, normalizePhone, verificationRecord } from "../../../../lib/verification";
import { csrfOkay, owner } from "../../../../lib/admin";
import { cancelPromo, campaignPromoCode, normalizePromo, reservePromo } from "../../../../lib/promo";
import { confirmedVehicle, catalogue } from "../../../../lib/vehicle-fit";
import { extrasInterest } from "../../../../lib/extras-core";
import drawing from "../../../../public/van-dimension-reference.json";
import { currentQueueCohort, currentQueueTermsVersion } from "../../../../lib/queue-cohort";
import { queueContractText, stockQueueTerms,textHash } from "../../../../lib/contract-text";
import { agreementTerms,stockCohort,stockVersion } from '../../../../lib/product-agreement';
import {googleContext} from '../../../../lib/google-purchase';
import {openaiCheckoutContext} from '../../../../lib/openai-ads';
import {orderNowQuote,type OrderNow} from '../../../../lib/order-now';

export async function POST(request: Request) {
  let input: { provider?: Provider; name?: string; email?: string; phone?: string; selection?: unknown; ownerTest?: boolean; promoCode?: string; termsVersion?: string; queueTermsAccepted?: boolean };
  try { input = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
  if(!input||typeof input!=='object'||Array.isArray(input))return json({error:'Invalid request'},400);
  const provider = input.provider;
  const testOwner = input.ownerTest === true ? await owner() : null;
  if (input.ownerTest && !testOwner) return json({ error: "Owner sign-in required for £1 test" }, 403);
  if (input.ownerTest && !csrfOkay(request)) return json({ error: "Invalid request origin" }, 403);
  const name = input.ownerTest ? "Tekoto owner payment test" : String(input.name || "").trim().slice(0, 120);
  const email = input.ownerTest ? testOwner!.email.toLowerCase() : normalizeEmail(input.email);
  const phone = input.ownerTest ? null : normalizePhone(input.phone);
  if (provider !== "stripe" && provider !== "paypal") return json({ error: "Choose Stripe or PayPal" }, 400);
  if (!input.ownerTest && env.TEKOTO_PAYMENTS_PAUSED !== "false") return json({ error: "Card payments are paused for a few days while we move to our new company account. Message us on WhatsApp and we will hold your place." }, 503);
  if (!input.ownerTest && env.TEKOTO_CHECKOUT_OPEN !== "true") return json({ error: "Queue payments are temporarily closed" }, 503);
  if (!name || !email || (!input.ownerTest && !phone)) return json({ error: "Enter your name, a usable email address and a valid mobile number" }, 400);
  if (!input.ownerTest && !contactMatched(await verificationRecord(request), email, phone || ""))
    return json({ error: "Enter matching email addresses and a valid mobile number before payment" }, 403);
  if (!input.ownerTest && input.queueTermsAccepted !== true) return json({ error: "Please accept the £99 queue terms before payment" }, 400);
  if (!liveConfigured(provider)) return json({ error: `${provider === "stripe" ? "Stripe" : "PayPal"} checkout is unavailable` }, 503);
  if (provider === "stripe" && !env.STRIPE_LIVE_WEBHOOK_SECRET?.startsWith("whsec_"))
    return json({ error: "Stripe payment reconciliation is not ready" }, 503);
  const selected = input.selection && typeof input.selection === "object" ? input.selection as Record<string, unknown> : {};
  if(selected.queuePlan!==undefined&&!['stock','batch'].includes(String(selected.queuePlan)))return json({error:'Choose a valid queue.'},400);
  const newReservation=selected.reservationOfferVersion===reservationVersion;
  if(!input.ownerTest&&!newReservation)return json({error:'Refresh the Tekoto website to use the current reservation terms.'},409);
  if(newReservation&&!csrfOkay(request))return json({error:'Invalid request origin'},403);
  if(newReservation&&selected.queuePlan==='stock')return json({error:'15-day delivery is currently unavailable'},409);
  const stock=selected.queuePlan==='stock',version=newReservation?reservationVersion:stock?stockVersion:currentQueueTermsVersion;
  const terms=newReservation?reservationTermsFor(stock?'stock':'batch'):stock?stockQueueTerms:queueContractText;
  if(!input.ownerTest&&input.termsVersion!==version)return json({error:'Our delivery terms have changed. Refresh the page, review the current terms and try again. No payment has started.'},409);
  let orderNow:OrderNow|null=null;
  if(newReservation&&selected.orderNow===true){
    if(provider!=='stripe')return json({error:'Pay your first payment by card. PayPal is available for the £99 reservation.'},400);
    try{const ids=extrasInterest(selected.orderNowExtras),q=orderNowQuote(ids);orderNow={extras:ids,amountPence:q.amountPence,orderStagePence:q.orderStagePence,totalPence:q.totalPence,acceptedAt:new Date().toISOString()};}
    catch(e){return json({error:e instanceof Error?e.message:'Check your extras.'},400);}
  }
  const charge=input.ownerTest?100:orderNow?orderNow.amountPence:9900;
  const campaignVariant = selected.campaignVariant === "B" ? "B" : "A";
  const van = selected.van && typeof selected.van === "object" ? selected.van as Record<string, unknown> : {};
  const confirmed: Record<string,any> | null = input.ownerTest ? null : (newReservation?fitReservation(van):confirmedVehicle(van));
  if (!input.ownerTest && !confirmed) return json({error:"Please check your van and confirm its measurements before the £99 reservation."}, 409);
  const fitRecord = confirmed ? {
    initialFit:{ status:confirmed.fitStatus, version:newReservation?confirmed.fitReferenceVersion:catalogue.version, profileId:confirmed.profileId||confirmed.id },
    van:confirmed,
    fitReview:{ status:newReservation?'catalogue_fit_confirmed':'customer_acknowledged_dimensions', confirmedAt:new Date().toISOString(),
      referenceVersion:drawing.version, catalogueVersion:newReservation?confirmed.fitReferenceVersion:catalogue.version, profileId:confirmed.profileId||confirmed.id,
      acknowledgement:newReservation?'Fit matched to the current Tekoto van reference; loading clearance and payload require confirmation before a product order.':'Customer confirmed the space and available payload in their own van before reserving.' }
  } : {};
  // Apply the cohort offer server-side too, including older clients without a code.
  const automaticPromo = !newReservation && !input.ownerTest && !stock
    ? await db().prepare("SELECT code FROM promo_settings WHERE code = ? AND enabled = 1").bind(campaignPromoCode(campaignVariant)).first<{code:string}>()
    : null;
  const promoCode = (input.ownerTest || stock || newReservation) ? "" : automaticPromo?.code || normalizePromo(input.promoCode);
  // This checkout reserves the standard package only; legacy client-side upgrade
  // IDs must never turn unpriced optional equipment into a promised inclusion.
  const selection = JSON.stringify({ ...(orderNow?{orderNow}:{}), ...(newReservation?{reservationOfferVersion:reservationVersion,reservationSystemPricePence:stock?999500:reservationPrice(),reservationPlan:stock?'stock':'batch',deliveryPostcode:String(selected.deliveryPostcode||'').slice(0,12),registration:String(selected.registration||'').slice(0,10),productEmailConsent:selected.productEmailConsent===true,reservationPreviewId:selected.reservationPreviewId,extrasInterest:extrasInterest(selected.extrasInterest)}:{}), ...openaiCheckoutContext(request, selected, !!input.ownerTest), queuePlan:stock?'stock':'batch', campaignVariant, experimentId: 'spring-message-v1', agreementPreview: input.ownerTest?null:(newReservation?reservationTermsFor(stock?'stock':'batch'):agreementTerms(undefined,undefined,undefined,true,stock)), delivery: selected.delivery === 'delivery' ? 'delivery' : 'collection', finish: String(selected.finish || '').slice(0,100), marketingConsent:selected.marketingConsent===true, ...googleContext(input.ownerTest?{}:selected), ...fitRecord, selected: [], specificationVersion: "tekoto-standard-2026-11-03", promoCode, queueCohort: input.ownerTest ? null : stock?stockCohort:currentQueueCohort, queueTermsVersion: input.ownerTest ? null : version, queueTermsSnapshot:input.ownerTest?null:terms,queueTermsHash:input.ownerTest?null:await textHash(terms), queueTermsAcceptedAt: input.ownerTest ? null : new Date().toISOString(), ...(selected.marketingConsent === true ? { userAgent: (request.headers.get("user-agent") || "").slice(0, 512) } : {}) });
  const clientRequest=String(selected.reservationPreviewId||'');
  if(newReservation&&!/^TEKOTO-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(clientRequest))return json({error:'Valid reservation reference required'},400);
  const id = newReservation?clientRequest.slice(7):crypto.randomUUID();
  const prior=newReservation?await db().prepare('SELECT * FROM checkout_attempts WHERE id=?').bind(id).first<{provider:string;customer_email:string;customer_phone:string;selection_json:string;provider_reference:string}>():null;
  if(prior){let old:Record<string,unknown>={};try{old=JSON.parse(prior.selection_json)}catch{}
    if(prior.customer_email!==email||prior.customer_phone!==phone||prior.provider!==provider||((old as {orderNow?:{amountPence?:number}}).orderNow?.amountPence||0)!==(orderNow?.amountPence||0)||old.reservationOfferVersion!==reservationVersion||(old.van as {id?:string})?.id!==confirmed?.id)return json({error:'This request changed. Refresh and start a new reservation.'},409);
    const paid=await db().prepare('SELECT queue_number FROM live_queue_entries WHERE attempt_id=?').bind(id).first();if(paid)return json({error:'This reservation is already paid. Open My Tekoto; do not pay again.'},409);
    if(prior.provider_reference){
      if(provider==='stripe'){const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(prior.provider_reference),{headers:{Authorization:'Bearer '+env.STRIPE_LIVE_SECRET_KEY}}),v=await r.json() as {status?:string;url?:string};if(r.ok&&v.status==='open'&&v.url)return json({url:v.url,attempt:id,provider,amount:charge,currency:'GBP',termsVersion:version});return json({error:'Your previous checkout is paid, processing or expired. Check your account before starting another payment.'},409);}
      const bearer=await paypalLiveToken(),r=await fetch('https://api-m.paypal.com/v2/checkout/orders/'+encodeURIComponent(prior.provider_reference),{headers:{Authorization:'Bearer '+bearer}}),v=await r.json() as {status?:string;links?:{rel:string;href:string}[]};const url=v.links?.find(l=>l.rel==='approve')?.href;if(r.ok&&['CREATED','APPROVED','PAYER_ACTION_REQUIRED'].includes(v.status||'')&&url)return json({url,attempt:id,provider,amount:9900,currency:'GBP',termsVersion:version});return json({error:'Check your PayPal payment status before paying again.'},409);
    }
  }
  const origin = new URL(request.url).origin;
  await db().prepare("INSERT INTO checkout_attempts (id, provider, customer_name, customer_email, customer_phone, selection_json, created_at, mode) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(id, provider, name, email, phone, selection, new Date().toISOString(), input.ownerTest ? "live_test_1gbp" : "live").run();
  if(newReservation){const winner=await db().prepare('SELECT provider,customer_email,customer_phone,selection_json FROM checkout_attempts WHERE id=?').bind(id).first<any>();if(!winner||winner.provider!==provider||winner.customer_email!==email||winner.customer_phone!==phone||(JSON.parse(winner.selection_json).van?.id!==confirmed?.id))return json({error:'Reservation details changed. Refresh before paying.'},409);}
  if (promoCode && !await reservePromo(id, promoCode)) return json({ error: "This promotion is unavailable. Check the code or contact info@tekoto.com. Your £99 payment has not started." }, 409);
  try {
    let reference: string;
    let url: string;
    if (provider === "stripe") {
      const form = new URLSearchParams({
        mode: "payment", "line_items[0][price_data][currency]": "gbp", "line_items[0][price_data][unit_amount]": String(charge),
        "line_items[0][price_data][product_data][name]": input.ownerTest ? "Tekoto owner-only £1 payment test — no queue place" : orderNow ? `Tekoto order — first payment (order total £${(orderNow.totalPence/100).toLocaleString("en-GB",{minimumFractionDigits:2})} incl. VAT)` : newReservation ? "Tekoto £99 reservation — £7,995 system" : stock ? "Tekoto UK ready-stock queue — refundable £99 place" : "Tekoto production batch queue — refundable £99 place",
        "line_items[0][quantity]": "1", customer_email: email, client_reference_id: id,
        "metadata[attempt_id]": id,
        success_url: `${origin}/checkout-result?provider=stripe&attempt=${id}&session_id={CHECKOUT_SESSION_ID}${input.ownerTest ? "&test=1" : ""}`,
        cancel_url: input.ownerTest ? `${origin}/admin/payment-test?cancelled=1` : `${origin}/?checkout=cancelled`,
      });
      if (promoCode) form.set("expires_at", String(Math.floor(Date.now() / 1000) + 3 * 60 * 60));
      const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST", headers: { Authorization: `Bearer ${env.STRIPE_LIVE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": id }, body: form,
      });
      const data = await response.json() as { id?: string; url?: string; error?: { message?: string } };
      if (!response.ok || !data.id || !data.url) throw new Error(data.error?.message || "Stripe checkout failed");
      reference = data.id; url = data.url;
    } else {
      const token = await paypalLiveToken();
      const response = await fetch("https://api-m.paypal.com/v2/checkout/orders", {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "PayPal-Request-Id": id },
        body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ custom_id: id, description: input.ownerTest ? "Tekoto owner-only £1 payment test — no queue place" : newReservation ? "Tekoto £99 reservation — £7,995 system" : stock ? "Tekoto UK ready-stock queue — refundable £99 place" : "Tekoto production batch queue — refundable £99 place", amount: { currency_code: "GBP", value: input.ownerTest ? "1.00" : "99.00" } }], application_context: { return_url: `${origin}/checkout-result?provider=paypal&attempt=${id}${input.ownerTest ? "&test=1" : ""}`, cancel_url: input.ownerTest ? `${origin}/admin/payment-test?cancelled=1` : `${origin}/#reserve`, user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING" } }),
      });
      const data = await response.json() as { id?: string; links?: { rel: string; href: string }[]; message?: string };
      url = data.links?.find(link => link.rel === "approve")?.href || "";
      if (!response.ok || !data.id || !url) throw new Error(data.message || "PayPal checkout failed");
      reference = data.id;
    }
    await db().prepare("UPDATE checkout_attempts SET provider_reference = ? WHERE id = ?").bind(reference, id).run();
    return json({ url,attempt:id,provider,amount:charge,currency:"GBP",termsVersion:version });
  } catch (error) {
    if (promoCode) await cancelPromo(id);
    return json({ error: error instanceof Error ? error.message : "Checkout failed" }, 502);
  }
}

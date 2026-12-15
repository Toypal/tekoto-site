import {ReservationCard} from '../reservation-card';
import {isReservation} from '../../../lib/reservation-account';
import {reconcileReservationPayment} from '../../../lib/reservation-payment';
import { env } from 'cloudflare:workers';
import { headers } from 'next/headers';
import { customerEmail } from '../../../lib/customer-auth';
import { db } from '../../../lib/checkout';
import { getOrder,payableStage } from '../../../lib/order-workflow';
import { instalments,londonDay } from '../../../lib/order-schedule';
import { dimensionConfirmation,orderQueue } from '../../../lib/fit-confirmation';
import { recordProductPayment,type ProductSession } from '../../../lib/product-payment';
import SamplePhotos from '../sample-photos';
import FitReview from '../fit-review';
import Dimensions from '../dimensions';
import '../portal.css';

export const dynamic='force-dynamic';
export const metadata={title:'Your order and payments · My Tekoto',robots:{index:false,follow:false},referrer:'same-origin' as const};
const money=(p:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100);
const day=(s:string)=>new Date(s.length===10?s+'T12:00:00Z':s).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'});
export default async function ProductOrder({searchParams}:{searchParams:Promise<{queue?:string;session_id?:string;confirmed?:string;issue?:string;rp?:string;token?:string;payment_issue?:string}>}){
 const p=await searchParams,queue=orderQueue(p.queue),email=await customerEmail(new Request('https://tekoto.com/my-tekoto/order',{headers:await headers()}));
 if(!email)return <main className="portal-page"><article className="portal-record"><h1>Sign in to your Tekoto order</h1><p>Use the email address from your £99 reservation to receive your one-time code.</p><a className="order-cta" href={queue?'/my-tekoto?queue='+queue:'/my-tekoto'}>Sign in to continue →</a></article></main>;
 const row=queue?await db().prepare("SELECT a.selection_json,s.refund_status,s.refund_requested_at,s.first_paid_at FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number WHERE q.queue_number=? AND lower(a.customer_email)=? AND a.mode='live'").bind(queue,email).first<{selection_json:string;refund_status:string|null;refund_requested_at:string|null;first_paid_at:string|null}>():null;
 if(!row||!queue||row.refund_status||row.refund_requested_at)return <main className="portal-page"><article className="portal-record"><h1>No active order available for payment</h1><a href="/my-tekoto">Return to your account</a></article></main>;
 let selected:Record<string,unknown>={};try{selected=JSON.parse(row.selection_json)}catch{}
 if(isReservation(selected)){
   let notice='',pending=false;if(p.rp&&/^[a-f0-9-]{36}$/.test(p.rp)){try{pending=!(await reconcileReservationPayment(queue,p.rp,p.session_id,p.token));notice=!pending?'Payment confirmed. Your receipt has been emailed.':'Your payment is being checked. Refresh shortly; do not pay again.'}catch(e){pending=true;notice=e instanceof Error?e.message:'Your payment needs review. Do not pay again.'}}
   return <main className="portal-page"><header className="portal-header"><a className="portal-brand" href="/">Tekoto</a><a href="/my-tekoto">My account</a></header><ReservationCard queue={queue} email={email} issue={p.payment_issue} notice={notice} hold={pending}/></main>;
 }
 let message='',hold=false;
 if(p.session_id&&/^cs_[a-zA-Z0-9_]+$/.test(p.session_id)&&env.STRIPE_LIVE_SECRET_KEY){const known=await getOrder(queue);if(Object.values(known.state.paymentSessions||{}).some(s=>s.id===p.session_id)){
   try{const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(p.session_id),{headers:{Authorization:'Bearer '+env.STRIPE_LIVE_SECRET_KEY}});const session=await r.json() as ProductSession;
     if(r.ok&&session.payment_status==='paid'){await recordProductPayment(session);message='Payment verified. Your receipt will be emailed to you.';}
     else {message='We’re checking your payment. Do not pay again; refresh this page to see the result.';hold=true;}
   }catch{message='We’re checking your payment. Do not pay again. Contact info@tekoto.com if it does not update.';hold=true;}
 }}
 const {state:s}=await getOrder(queue),stage=payableStage(s),amounts=s.totalPence?instalments(s.totalPence,s.readyStock):null;
 let selection:Record<string,unknown>={};try{selection=JSON.parse(row.selection_json);}catch{}
 const stock=selection.queuePlan==='stock';
 const checked=dimensionConfirmation(selection),van=(selection.van||{}) as Record<string,unknown>,started=!!(s.firstPaid||row.first_paid_at);
 const offer=!!(s.offerAt&&s.contract&&s.contractHash&&s.firstDue&&amounts),expired=!!(offer&&!started&&s.firstDue!<londonDay());
 const validAcceptance=!!(s.acceptedAt&&s.acceptedHash===s.contractHash);
 const fields=(action:string,stage?:string)=><><input type="hidden" name="action" value={action}/><input type="hidden" name="queue" value={queue}/>{stage&&<input type="hidden" name="stage" value={stage}/>}</>;
 const help=<a href="mailto:info@tekoto.com">Contact Tekoto</a>;
 return <main className="portal-page"><article className="portal-record"><a href="/my-tekoto">← My Tekoto</a>
   <p className="portal-eyebrow">YOUR ORDER · QUEUE #{queue}</p>
   <h1>{started?'Your product order':!checked?'Check your van dimensions':offer?'Your written offer and first payment':'Your dimensions are confirmed'}</h1>
   {message&&<p className="portal-current" role="status">{message}</p>}
   {p.issue&&<p role="alert" className="portal-current">{p.issue==='processing'?'We’re checking a payment. Do not pay again.':p.issue==='checkout'?'Secure checkout could not be opened. If you have already paid, do not pay again.':'Your order has changed or this step is not available. Check the details below before continuing.'} {help} if you need assistance.</p>}
   {!started&&!checked?<><Dimensions van={van}/><FitReview queue={queue}/><p>Confirming dimensions does not place an order or take a payment.</p></>:<>
     {checked&&<details><summary>Van dimensions confirmed · {day(checked)}</summary><Dimensions van={van}/></details>}
     <section id="next-step" className="portal-current">
       {stock&&started?<><h2>Ready-stock balance paid in full</h2><p>We received your £9,896 balance after the £99 credit. No further product payment is due.</p></>:started?<><h2>First payment received · order started</h2><p>Your £99 reservation credit has been applied. You do not need to make the first payment again.</p>{s.finalPaid?<p>Your final payment has been received.</p>:s.secondPaid?<p>Your second payment has been received. We request the final 10% after shipment and UK customs clearance.</p>:<p>{s.supplierDepositPaid?'The supplier deposit has been recorded.':'Tekoto’s next step is to arrange the supplier deposit.'} We’ll email you when the inspection is complete and the second payment is due.</p>}</>:
        !offer?<><h2>{stock?'Waiting for UK stock and a handover slot':'Next: your written offer'}</h2><p>Your dimension check is saved. There’s nothing to pay now. We’ll email you when your specification, price, delivery window and payment schedule are ready. You can return here to review the offer and pay.</p></>:
        expired?<><h2>This offer’s payment deadline has passed</h2><p>Do not send a payment. {help} to ask about the next available delivery slot.</p></>:
        <><h2>{stock?'Ready-stock balance':'First 45% payment'}: {money(amounts!.first)}</h2><p>Order total: {money(s.totalPence!)}. We’ve deducted your £99 reservation from this payment. Pay by <strong>{day(s.firstDue!)}</strong> to start your order.</p></>}
     </section>
     {s.separateHaulage&&(s.readyStock?(offer&&(!expired||s.finalPaid)):(s.finalPaid&&s.clearanceAt))&&!s.localDeliveryAt&&<section id="haulage" className="portal-current"><h2>Collection or home delivery</h2><p>{s.appointmentAddress?'Free collection is by appointment in Felixstowe or Southampton. We’ll send the exact address with your appointment details.':'Free collection is by appointment at the warehouse in your offer.'} Wait for our release instructions before travelling.</p>{s.haulageRequest?<p>Your quote request for <strong>{s.haulageRequest.postcode}</strong> is saved. Nothing is booked or charged. Contact Tekoto if your details change.</p>:<form method="post" action="/api/customer/order">{fields('haulage_quote')}<label>Delivery postcode <input name="postcode" autoComplete="postal-code" required maxLength={9}/></label><label>Access or unloading needs (optional)<textarea name="access" maxLength={500}/></label><p>Tekoto will use these details to obtain a separate haulier quote. You can decline it and collect instead.</p><button>Request a haulier quote</button></form>}</section>}
     {started&&s.paymentTimedOffer&&(s.estimatedUkArrival||s.updatedArrivalWindow)&&<p className="portal-current"><strong>Updated estimated UK arrival:</strong> {s.estimatedUkArrival?day(s.estimatedUkArrival):s.updatedArrivalWindow}. We’ll confirm your collection or delivery appointment after customs clearance.</p>}
     {offer&&<><h2>Your written offer</h2><p><strong>Delivery window:</strong> {s.deliveryWindow}</p>{!stock&&<p>Second 45%: {money(amounts!.second)}{s.secondCustomerDue?', due '+day(s.secondCustomerDue):', requested after inspection, three working days before the supplier balance'}. Final 10%: {money(amounts!.final)}, requested after shipment and UK customs clearance.</p>}
       {!started&&<SamplePhotos/>}
       <details open={!validAcceptance}><summary>Your specification and product-order terms</summary><pre className="order-contract">{s.contract}</pre></details>
       {validAcceptance&&<p>Offer accepted on {day(s.acceptedAt!)}. A copy is sent to your payment email.</p>}
       {!started&&!expired&&!validAcceptance&&!hold?<form action="/api/customer/order" method="post">{fields('accept_and_pay','first')}<input type="hidden" name="contract_hash" value={s.contractHash}/>
         <label className="order-check"><input type="checkbox" name="agree" required/><span>I have read and accept this written offer, the payment schedule, and the cancellation and return terms.</span></label>
         <button type="submit">Accept offer and pay {money(amounts!.first)} →</button><p>You’ll enter your card details in secure checkout. Your order starts only when payment is confirmed.</p></form>:
       validAcceptance&&stage&&!expired&&!hold&&!(stage==='first'&&started)&&!(stage==='second'&&s.secondCustomerDue!<londonDay())?<form method="post" action="/api/customer/order">{fields('pay',stage)}<button type="submit">Pay {money(amounts![stage])} · {stage==='first'?(stock?'ready-stock balance':'first 45%'):stage==='second'?'second 45%':'final 10%'} →</button></form>:null}
       {stage==='second'&&s.secondCustomerDue!<londonDay()&&<p>The second-payment deadline has passed. {help} to reconfirm your delivery batch.</p>}</>}
   </>}
 </article></main>;
}

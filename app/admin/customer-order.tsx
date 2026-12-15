import type { QueueRow } from '../../lib/admin';
import type { OrderState } from '../../lib/order-workflow';
import { dimensionConfirmation } from '../../lib/fit-confirmation';
import { instalments,londonDay,shiftDays } from '../../lib/order-schedule';
import { savedQuote,readyTerms,standardSpec,drawingVersion,drawingBasis,type SharedOffer } from '../../lib/standard-offer';
import {freightEstimate,returnDepot,collectionPolicy} from '../../lib/product-agreement';
import './customer-order.css';

const money=(p:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100);
const human=(d:string)=>new Date(d.length===10?d+'T12:00:00Z':d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/London'});
export function CustomerOrder({row,state:s,settings}:{row:QueueRow;state:OrderState;settings:SharedOffer|null}){
 const n=row.queue_number,fields=(action:string)=><><input type="hidden" name="queue" value={n}/><input type="hidden" name="action" value={action}/></>;
 if(row.refund_status||row.refund_requested_at)return <p><strong>Offer unavailable:</strong> this reservation has a refund recorded or in progress.</p>;
 let fit:string|null=null;try{fit=dimensionConfirmation(JSON.parse(row.selection_json));}catch{}
 if(!s.offerAt){
   if(row.first_paid_at||s.firstPaid)return <p>A first payment is already recorded. Review the existing order; do not issue a new offer.</p>;
   let quote;try{quote=savedQuote(row.selection_json,row.promo_code,row.promo_discount_pence);}catch{return <p>This reservation does not match the standard price list or specification. Review it individually before issuing an offer.</p>;}
   const amounts=instalments(quote.total,quote.stock),ready=readyTerms(settings,quote.delivery,quote.addressPromised);
   if(quote.stock)return <section className="order-box" aria-label="UK ready-stock offer"><h3>UK ready-stock queue · £99 paid</h3><p>No batch instalments. Notify this customer only when a UK unit is allocated to them and a handover slot is available. Balance: <strong>{money(amounts.first)}</strong>.</p>
    <form method="post" action="/api/admin/order">{fields('stock_offer')}<input type="hidden" name="confirm_offer" value="send"/><input type="hidden" name="settings_revision" value={settings?.revision||''}/><label>Available handover date <input type="date" required name="slot" min={shiftDays(londonDay(),1)} max={shiftDays(londonDay(),14)}/></label><label><input type="checkbox" required name="stock_held" value="yes"/> I have set aside a cleared UK unit for this customer and confirmed handover availability within two weeks.</label><button disabled={!ready}>Notify customer and send ready-stock offer</button></form></section>;
   return <section className="order-box" aria-label="Customer offer"><h3>Customer offer</h3>
    <p>Standard two-module system · {quote.finish} · {quote.separateHaulage?'Free self-collection · optional haulage excluded':quote.delivery==='collection'?'Self-collection':'UK delivery'}{row.promo_code?' · '+row.promo_code:''}</p>
    <p><strong>{money(quote.total)} total</strong> including VAT. First payment <strong>{money(amounts.first)}</strong> after their £99 credit. Then {money(amounts.second)} after inspection and {money(amounts.final)} before handover.</p>
    <p>{fit?'Van dimensions confirmed on '+human(fit)+'.':'The customer must confirm their van dimensions before paying.'} The delivery estimate follows the payments.</p>
    <form method="post" action="/api/admin/order">{fields('offer')}<input type="hidden" name="settings_revision" value={settings?.revision||''}/>
      <label className="order-change"><input type="checkbox" name="change_spec"/> Change the standard specification for this customer</label>
      <label className="order-variation">Agreed change<textarea name="spec_change" rows={3} maxLength={1500} placeholder="Describe only what is different."/><small>Only changes that leave the agreed price, dimensions and payload unchanged.</small></label>
      <button type="submit" name="confirm_offer" value="send" disabled={!ready}>Send offer to {row.customer_name}</button>
      {ready?<p className="order-hint">Emails the written offer and payment link to {row.customer_email}. No payment is taken.</p>:<p className="order-hint">Sending is on hold. Confirm the shared specification and return details.{quote.addressPromised?' This reservation was promised the collection address in its offer; enter it in the shared settings.':''} <a href="#standard-offer">Complete the shared offer setup once</a> for all customers. No customer details need re-entering.</p>}
    </form></section>;
 }
 if(s.readyStock)return <section className="order-box"><h3>UK ready-stock offer</h3><p>{s.deliveryWindow}</p><p>{s.firstPaid?'Balance paid in full.':'£9,896 payable only if the customer accepts.'}</p>{!s.firstPaid&&s.firstDue&&s.firstDue>=londonDay()&&<form method="post" action="/api/admin/order">{fields('retry_offer')}<button>Retry availability email</button></form>}{s.firstPaid&&!s.localDeliveryAt&&<form method="post" action="/api/admin/order">{fields('local_delivery')}<input type="date" name="day" max={londonDay()} defaultValue={londonDay()} required/><button>Record completed handover</button></form>}{s.localDeliveryAt&&<p>Handover recorded: {human(s.localDeliveryAt)}</p>}</section>;
 const actions=[
  ['supplier_deposit','Record supplier deposit paid',s.supplierDepositPaid,!!s.firstPaid],
  ['inspection','Record inspection passed',s.inspectionAt,!!s.supplierDepositPaid],
  ['supplier_balance','Record supplier balance paid',s.supplierBalancePaid,!!s.secondPaid],
  ['shipment','Record shipment',s.shippedAt,!!s.supplierBalancePaid],
  ['clearance','Record UK customs clearance',s.clearanceAt,!!s.shippedAt],
  ['local_delivery','Record delivery or collection',s.localDeliveryAt,!!s.clearanceAt&&!!s.finalPaid],
 ] as const;
 return <section className="order-box"><h3>{s.firstPaid?'Order in progress':'Offer issued'}</h3>
  <p>{s.totalPence?money(s.totalPence)+' including VAT. ':''}Issued {human(s.offerAt)}. {row.offer_mail_status==='sent'?'Offer email sent.':row.offer_mail_status==='sending'?'Email being sent.':'Email delivery not confirmed.'}</p>
  {row.offer_mail_status!=='sent'&&!s.firstPaid&&s.firstDue&&s.firstDue>=londonDay()&&<form method="post" action="/api/admin/order">{fields('retry_offer')}<button>Retry the original offer email</button></form>}
  <p>{s.haulageRequest&&<strong>Requested haulier quote: {s.haulageRequest.postcode} · {s.haulageRequest.access||'No access notes'}. Contact the customer with a separate quote; nothing is booked.</strong>}</p>
  <p>First payment: {s.firstPaid?'received '+human(s.firstPaid):s.firstDue?'due '+human(s.firstDue):'awaiting payment'}. Second payment: {s.secondPaid?'received '+human(s.secondPaid):s.secondCustomerDue?'due '+human(s.secondCustomerDue):'after inspection'}. Final payment: {s.finalPaid?'received '+human(s.finalPaid):'after UK clearance'}.</p>
  <p>{s.estimatedUkArrival?'Estimated UK arrival: '+human(s.estimatedUkArrival):s.updatedArrivalWindow?'Updated estimated UK arrival: '+s.updatedArrivalWindow:s.deliveryWindow}</p>
  {s.supplierDepositDeadline&&!s.supplierDepositPaid&&<p><strong>Supplier deposit due {human(s.supplierDepositDeadline)}.</strong></p>}
  {s.supplierBalanceDue&&!s.supplierBalancePaid&&<p>Supplier balance due {human(s.supplierBalanceDue)}.</p>}
  <details><summary>Issued offer and recorded milestones</summary><p style={{whiteSpace:'pre-wrap'}}>{s.contract}</p>{actions.filter(a=>a[2]).map(a=><p key={a[0]}>{a[1].replace('Record ','')}: {human(a[2]!)}</p>)}</details>
  {actions.filter(a=>!a[2]&&a[3]).map(([action,label])=><form key={action} method="post" action="/api/admin/order">{fields(action)}<label>Actual date <input type="date" name="day" required max={londonDay()} defaultValue={londonDay()}/></label> <button>{label}</button></form>)}
 </section>;
}
export function StandardOfferSetup({settings}:{settings:SharedOffer|null}){
 return <section id="standard-offer" className="order-setup"><details><summary>Standard offer settings · applies to all customers</summary>
  <p>Set these once. Each new offer takes a copy. Issued offers do not change.</p>
  <form method="post" action="/api/admin/standard-offer">
   <input type="hidden" name="revision" value={settings?.revision||''}/><input type="hidden" name="drawing" value={drawingVersion}/>
   <p>{standardSpec}</p><p>{drawingBasis}</p>
   <p>Check installed weight separately from transport weight, and folded height separately from height on the loading rails. If the supplier figures differ, resolve them before confirming.</p>
   <label><input required type="checkbox" name="verified"/> I have checked the supplier’s final written specification against the dimensions and weight shown above. They match.</label>
   <p><strong>Standard collection:</strong> {collectionPolicy}</p>
   <label>Collection address for earlier reservations only (optional)<input name="collection_point" maxLength={750} defaultValue={settings?.collection_point||''}/><small>Only needed if that customer’s reservation promised an address in the written offer. New offers do not use this field.</small></label>
   <details open={!settings}><summary>Standard return information for the written terms</summary><p>Use the actual receiving depot and supported carriage estimate, not the correspondence address or a placeholder.</p>
    <label>Return delivery address<textarea required name="returns_address" maxLength={750} defaultValue={settings?.returns_address||returnDepot}/></label>
    <p>{freightEstimate}</p>
   </details><button>Save standard settings</button>
  </form></details></section>;
}

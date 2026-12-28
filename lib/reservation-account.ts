import type {ExtraPlan} from './extras-core';
import {ensureReservationAccess} from './customer-access';
import {requestBrochure,consentVersion} from './brochure';
import R from './reservation-core.cjs';
import {db} from './checkout';
import {agreementTerms,returnDepot,freightEstimate,collectionPolicy} from './product-agreement';
import {reservationStandardSpec as standardSpec,drawingBasis} from './standard-offer';
import {textHash} from './contract-text';
import {queueMail} from './mail-jobs';
export type Stage={id:string;label:string;amount:number;when:string;dueAt?:string;percent?:number;baseAmount?:number;extrasAmount?:number};
export type Account={version:string;paidAt:string;window:{date:string;month:string};schedule:Stage[];contract:string;contractHash:string;acceptedAt?:string;fitAcknowledgedAt?:string;fulfilment?:string;note?:string;revisedDate?:string;extraPlans?:ExtraPlan[];checkoutDraft?:{id:string;stage:string;provider:'stripe'|'paypal';amount:number;createdAt:string;expiresAt:string;addedIds:string[]}};
export type AccountRow={queue_number:number;attempt_id:string;state_json:string;revision:number;customer_name:string;customer_email:string;customer_phone?:string;selection_json:string;refund_status:string|null;refund_requested_at:string|null};
export function isReservation(s:Record<string,unknown>){return [R.VERSION,R.PREVIOUS_VERSION,R.LEGACY_VERSION].includes(s.reservationOfferVersion);}
export const money=(p:number)=>R.money(p) as string;
export const date=(s:string)=>new Date(s.length===10?s+'T12:00:00Z':s).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'});
export function productContract(paidAt:string,savedSchedule?:Stage[]){
 const schedule=savedSchedule||R.schedule('batch',Date.parse(paidAt)) as Stage[],window=R.delivery(Date.parse(paidAt));
 const systemPrice=money(schedule.reduce((sum,s)=>sum+(s.baseAmount??s.amount),0));
 const equal=String(schedule[1]?.label||'').startsWith('First payment'),ver=equal?R.VERSION:R.PREVIOUS_VERSION;
 const payments='Your payments. System price '+systemPrice+' including VAT. Your £99 reservation is credited once against '+(equal?'your first payment':'the first 20%')+'. '+schedule.slice(1).map(s=>`${s.label}: ${money(s.amount)} no later than ${date(s.dueAt!)}.`).join(' ')+' All deadlines are anchored to your '+(equal?'first payment or ':'')+'verified £99 payment on '+date(paidAt)+'. They are not reset by an offer, acceptance or later payment. Later payments are not automatic charges. Your product order starts when you accept these terms and the first product payment is verified.';
 const handover='Handover. Estimated delivery '+date(window.date)+' ('+window.month+'), approximately 90 calendar days from your '+(equal?'first payment or ':'')+'£99 payment, conditional on timely payments. Inspection, shipping, customs and transport can affect timing. The agreed system price is fixed and will not increase. If you miss a payment deadline, Tekoto may revise your delivery window or cancel the order and refund the payments received. We will notify you in writing of any revised delivery window or cancellation and refund. Your money is not automatically forfeited. Your cancellation and statutory rights remain unaffected.';
 return agreementTerms(returnDepot,freightEstimate,collectionPolicy).split('\n\n').map(p=>p.startsWith('TEKOTO CUSTOMER')?'TEKOTO CUSTOMER ORDER AGREEMENT · '+ver+' · agreement updated '+(equal?'28':'4')+' December 2026':p.startsWith('Your order.')?'Your order. You receive one removable camper interior supplied as a pair, not a van or installation. This saved agreement and the specification below are your written product offer at '+systemPrice+' including VAT. Check the dimensions against your own van before accepting. Tekoto remains responsible for the agreed specification and its fit advice.':p.startsWith('Your payments.')?payments:p.startsWith('Handover.')?handover:p.startsWith('Outward delivery.')?'Outward delivery. '+collectionPolicy+' Optional UK-wide home delivery starts from £250 and varies by postcode. It is separate from the '+systemPrice+' system and the four instalments; it is only booked and charged after you accept its separate quote.':p).join('\n\n')+'\n\nYOUR INCLUDED SYSTEM\n'+standardSpec+'\n\nVAN LOADING AND SPACE\n'+drawingBasis;
}
export async function ensureAccount(queue:number,attemptId:string){
 const row=await db().prepare('SELECT a.selection_json,q.paid_at FROM checkout_attempts a JOIN live_queue_entries q ON q.attempt_id=a.id WHERE q.queue_number=? AND a.id=?').bind(queue,attemptId).first<{selection_json:string;paid_at:string}>();
 if(!row||!isReservation(JSON.parse(row.selection_json)))return;
 const selection=JSON.parse(row.selection_json),legacy=selection.reservationOfferVersion===R.LEGACY_VERSION;
 const schedule=selection.reservationPaymentSchedule||R.schedule('batch',Date.parse(row.paid_at),legacy?799500:undefined,legacy?3:7,selection.reservationOfferVersion);
 const contract=productContract(row.paid_at,schedule),state:Account={version:selection.reservationOfferVersion,paidAt:row.paid_at,window:R.delivery(Date.parse(row.paid_at)),schedule,contract,contractHash:await textHash(contract),fulfilment:'Reserved'};
 await db().prepare('INSERT INTO reservation_accounts(queue_number,attempt_id,state_json,revision,updated_at) VALUES(?,?,?,0,?) ON CONFLICT DO NOTHING').bind(queue,attemptId,JSON.stringify(state),new Date().toISOString()).run();
}
export async function account(queue:number,email?:string):Promise<(AccountRow&{state:Account})|null>{
 const row=await db().prepare(`SELECT r.*,a.customer_name,a.customer_email,a.customer_phone,a.selection_json,s.refund_status,s.refund_requested_at FROM reservation_accounts r JOIN checkout_attempts a ON a.id=r.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=r.queue_number WHERE r.queue_number=? ${email?'AND lower(a.customer_email)=?':''}`).bind(...(email?[queue,email]:[queue])).first<AccountRow>();
 if(!row)return null;
 const state:Account=JSON.parse(row.state_json);
 // Extend unsigned legacy reservations to the newly approved seven-day first
 // deadline. Amounts, later deadlines and accepted agreements remain unchanged.
 if(!state.acceptedAt&&state.version===R.LEGACY_VERSION){
  const schedule=state.schedule.map(stage=>stage.id==='order'&&Date.parse(stage.dueAt!)<Date.parse(R.deadline(Date.parse(state.paidAt),7))?{...stage,dueAt:R.deadline(Date.parse(state.paidAt),7),when:'Within 7 days of reservation'}:stage);
  const contract=productContract(state.paidAt,schedule);
  await saveAccount(row,{...state,version:R.PREVIOUS_VERSION,schedule,contract,contractHash:await textHash(contract)});return account(queue,email);
 }
 // Refresh unsigned offers only; accepted agreements and their hashes remain immutable.
 if(!state.acceptedAt){const contract=productContract(state.paidAt,state.schedule);if(state.contract!==contract){await saveAccount(row,{...state,contract,contractHash:await textHash(contract)});return account(queue,email);}}
 return {...row,state};
}
export async function saveAccount(row:AccountRow,state:Account){
 const r=await db().prepare('UPDATE reservation_accounts SET state_json=?,revision=revision+1,updated_at=? WHERE queue_number=? AND revision=?').bind(JSON.stringify(state),new Date().toISOString(),row.queue_number,row.revision).run();if(!r.meta.changes)throw Error('Your account changed. Refresh and try again.');
}
export async function payments(queue:number){return (await db().prepare('SELECT * FROM reservation_payments WHERE queue_number=? ORDER BY created_at').bind(queue).all<Payment>()).results;}
export type Payment={id:string;queue_number:number;stage:string;provider:'stripe'|'paypal';amount:number;status:string;request_json:string;provider_reference:string|null;checkout_url:string|null;provider_payment_id:string|null;created_at:string;expires_at:string;paid_at:string|null};
export function progress(state:Account,paid:Payment[],at=Date.now()){
 const stages=state.schedule.slice(1),done=new Map(paid.filter(p=>p.status==='paid').map(p=>[p.stage,p]));
 const next=stages.find(s=>!done.has(s.id));
 const missed=stages.some(s=>done.has(s.id)?Date.parse(done.get(s.id)!.paid_at!)>Date.parse(s.dueAt!):at>Date.parse(s.dueAt!));
 return {next,done,missed,complete:!next,windowActive:!missed||!!state.revisedDate};
}
export async function reservationReceipt(queue:number,attemptId:string,recipient:string,resend=false){
 await ensureAccount(queue,attemptId);const a=await account(queue);if(!a)return false;
 if(a.customer_email.toLowerCase()!==recipient.toLowerCase()||a.attempt_id!==attemptId)return false;
 const receipt=await db().prepare('SELECT provider,provider_payment_id FROM live_queue_entries WHERE queue_number=? AND attempt_id=?').bind(queue,attemptId).first<{provider:string;provider_payment_id:string}>();if(!receipt)return false;
 const s=a.state,reference=`TK-Q-${String(queue).padStart(6,'0')}-${attemptId.replaceAll('-','').slice(0,8).toUpperCase()}`;
 const first=s.schedule[1],body=['Your £99 payment is confirmed and your Tekoto camper kit is reserved. Your £99 is fully refundable before you accept a product order.','Your next step: open your account, review your order and pay your first instalment of '+money(first.amount)+' no later than '+date(first.dueAt!)+'. Your private sign-in link is provided in a separate email.',['Receipt reference: '+reference,'Amount received: £99.00 GBP','Received: '+date(s.paidAt),'Payment method: '+(receipt.provider==='stripe'?'Debit or credit card':'PayPal'),'Payment reference: '+receipt.provider_payment_id].join('\n'),'Your £99 forms part of your '+money(s.schedule.reduce((total,stage)=>total+(stage.baseAmount??stage.amount),0))+' system price.\nEstimated delivery: '+s.window.month+' ('+date(s.window.date)+'), conditional on timely payments.\nUK-wide delivery starts from £250 and varies by postcode, quoted separately.','Your camper kit comes with a 1-year full warranty, lifetime parts support and 30-day returns.'].join('\n\n')+'\n\n----------\n\n'+[String(JSON.parse(a.selection_json).queueTermsSnapshot||''),s.contract].join('\n\n');
 const sent=await queueMail('reservation-v3-confirmation-'+queue,queue,recipient,'Your Tekoto camper kit is reserved: £99 receipt and next step',body,{hi:a.customer_name,action:['Open your account','https://tekoto.com/my-tekoto'],resend});
 await ensureReservationAccess(queue,attemptId,recipient,a.customer_name);
 await db().prepare('INSERT INTO queue_confirmation_emails(queue_number,reference,recipient,status,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(queue_number) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at').bind(queue,reference,recipient,sent?'sent':'review_required',new Date().toISOString()).run();
 const selected=JSON.parse(a.selection_json);
 if(selected.productEmailConsent===true){
  const lead=await db().prepare('SELECT id FROM website_brochure_leads WHERE email=?').bind(recipient).first();
  if(!lead){try{await requestBrochure(new Request('https://tekoto.com/api/brochure/request',{method:'POST',headers:{Origin:'https://tekoto.com','Content-Type':'application/json','cf-connecting-ip':'verified-reservation-'+attemptId},body:JSON.stringify({name:a.customer_name,email:recipient,emailConfirm:recipient,phone:a.customer_phone,consentVersion})}));}catch{console.error('Reservation brochure confirmation needs review',queue);}}
 }
 return sent;
}

// Include the saved, extras-adjusted amounts in the paused reservation event.
// Customers receive dates from their agreement rather than generic day offsets.
export async function reservationEmailPayload(queue:number){
 const a=await account(queue);if(!a)return {};
 return {queue,account_url:'https://tekoto.com/my-tekoto/order?queue='+queue,
  payment_schedule:a.state.schedule.slice(1).map(stage=>({id:stage.id,label:stage.id==='order'&&!String(stage.label).startsWith('First payment')?'First 20%, less your £99':stage.label,amount:money(stage.amount),amount_pence:stage.amount,due_at:stage.dueAt,due_label:date(stage.dueAt!),first:stage.id==='order'})),
  system_price:money(a.state.schedule.reduce((total,stage)=>total+(stage.baseAmount??stage.amount),0)),
  order_total:money(a.state.schedule.reduce((total,stage)=>total+stage.amount,0)),
  first_payment_due_at:a.state.schedule[1].dueAt};
}

import { db } from './checkout';
import { getOrder,saveOrder } from './order-workflow';
import { instalments,workingDays,ukHolidays,londonDay,shiftDays } from './order-schedule';
import { estimatedArrival } from './standard-offer';
import { queueMail } from './mail-jobs';
import {safeFunnelSignal} from './email-funnel';
export type ProductSession={id?:string;client_reference_id?:string;payment_status?:string;amount_total?:number;currency?:string;payment_intent?:string;created?:number};
export async function recordProductPayment(session:ProductSession){
 const match=/^tekoto-order:(\d+):(first|second|final):([0-9a-f-]{36})$/.exec(session.client_reference_id||'');
 if(!match||session.payment_status!=='paid'||session.currency!=='gbp'||!session.payment_intent)throw Error('Product payment not verified');
 const queue=Number(match[1]),stage=match[2] as 'first'|'second'|'final';
 const {state:s,revision}=await getOrder(queue),registered=s.paymentSessions?.[stage];
 if(!s.totalPence||!registered||registered.id!==session.id||registered.amount!==session.amount_total||instalments(s.totalPence,s.readyStock)[stage]!==session.amount_total)throw Error('Payment does not match the recorded order');
 const field=stage==='first'?'firstPaid':stage==='second'?'secondPaid':'finalPaid';
 if(!s[field]){
   s[field]=new Date().toISOString();registered.paid=session.payment_intent;
   if(s.readyStock&&stage==='first')s.finalPaid=s.firstPaid;
   if(!s.readyStock&&stage==='first'){const paid=londonDay(s.firstPaid!),holidays=await ukHolidays();s.supplierDepositDeadline=workingDays(paid,3,holidays);if(s.paymentTimedOffer)s.updatedArrivalWindow=estimatedArrival(paid,paid,holidays,s.rollingEstimate);}
   if(stage==='second'&&s.paymentTimedOffer&&!s.rollingEstimate)s.estimatedUkArrival=shiftDays(londonDay(s.secondPaid!),60);
   await saveOrder(queue,s,revision);
 }
 // Retry the projection even after an interrupted first delivery. Some paid queues have no admin row yet.
 const column=stage==='first'?'first_paid_at':stage==='second'?'second_paid_at':'final_paid_at';
 await db().prepare(`INSERT INTO live_queue_admin(queue_number,${column},updated_at) VALUES(?,?,?) ON CONFLICT(queue_number) DO UPDATE SET ${column}=COALESCE(live_queue_admin.${column},excluded.${column}),updated_at=excluded.updated_at`).bind(queue,s[field],new Date().toISOString()).run();
 const row=await db().prepare('SELECT a.customer_email FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id WHERE q.queue_number=?').bind(queue).first<{customer_email:string}>();
 if(row)await queueMail(`order-${queue}-${stage}-receipt`,queue,row.customer_email,`Your Tekoto ${s.readyStock?'ready-stock balance':stage+' payment'} receipt`,`Payment confirmed: £${(session.amount_total!/100).toFixed(2)} GBP.\nQueue #${queue}. ${s.readyStock?'UK ready-stock balance paid in full.':'Stage: '+stage+'.'}\nPayment reference: ${session.payment_intent}\nYour order: https://tekoto.com/my-tekoto/order?queue=${queue}\nNo further payment has been charged.${s.paymentTimedOffer&&(s.estimatedUkArrival||s.updatedArrivalWindow)?'\nEstimated UK arrival: '+(s.estimatedUkArrival||s.updatedArrivalWindow)+'. Handover follows customs clearance.':''}\n\nTekoto · Heartoid Ltd · info@tekoto.com`);
 if(row)await safeFunnelSignal('product_paid',session.payment_intent!,row.customer_email,'',{stage,amount:session.amount_total,queue});
 return queue;
}

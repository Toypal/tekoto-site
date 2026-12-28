// "Order now" from the website: the customer pays the £99 reservation and the rest of the
// first of four equal payments in one Stripe checkout. The reservation pipeline creates the
// queue place and account as usual; this module then records the first product payment.
import R from './reservation-core.cjs';
import {db} from './checkout';
import {quoteExtras,catalogue,type ExtraPlan} from './extras-core';
import {account,saveAccount,productContract,money,date,type Account} from './reservation-account';
import {textHash} from './contract-text';
import {queueMail} from './mail-jobs';
import {cancellationNotice} from './product-agreement';
import {safeFunnelSignal} from './email-funnel';

export type OrderNow={extras:string[];amountPence:number;orderStagePence:number;totalPence:number;acceptedAt:string};

// Prices are computed on the server from the current offer and the product catalogue.
export function orderNowQuote(extras:string[],at=Date.now()){
 const base=R.offer('batch',at).total as number;
 const schedule=R.schedule('batch',at,base) as {id:string;label:string;amount:number;percent?:number;dueAt?:string}[];
 const quote=quoteExtras(schedule,['reservation'],[],extras);
 const order=quote.schedule.find(s=>s.id==='order')!;
 return {quote,orderStagePence:order.amount,amountPence:(R.DEPOSIT as number)+order.amount,totalPence:quote.orderTotal};
}

export function readOrderNow(selection:Record<string,unknown>):OrderNow|null{
 const o=selection.orderNow as OrderNow|undefined;
 return o&&Number.isSafeInteger(o.amountPence)&&o.amountPence>9900&&Array.isArray(o.extras)?o:null;
}

// Called after the queue place exists. Safe to call more than once.
export async function finalizeOrderNow(queue:number,attemptId:string,session:{id?:string;payment_intent?:string;amount_total?:number}){
 const row=await db().prepare('SELECT selection_json FROM checkout_attempts WHERE id=?').bind(attemptId).first<{selection_json:string}>();
 if(!row)return;
 const o=readOrderNow(JSON.parse(row.selection_json));if(!o)return;
 const done=await db().prepare("SELECT id FROM reservation_payments WHERE queue_number=? AND stage='order' AND status='paid'").bind(queue).first();
 if(done)return;
 const a=await account(queue);if(!a){console.error('Tekoto order-now account missing',queue);return;}
 const quote=quoteExtras(a.state.schedule,['reservation'],a.state.extraPlans||[],o.extras);
 const stage=quote.schedule.find(s=>s.id==='order')!;
 if(9900+stage.amount!==session.amount_total){console.error('Tekoto order-now amount needs review',queue,session.amount_total,9900+stage.amount);return;}
 const now=new Date().toISOString(),id=crypto.randomUUID(),plans=[...(a.state.extraPlans||[])];
 const plan:ExtraPlan|undefined=quote.items.length?{id,items:quote.items,allocations:quote.allocations,acceptedAt:o.acceptedAt,catalogueVersion:catalogue.version,confirmedAt:now,paymentId:id}:undefined;
 if(plan)plans.push(plan);
 const contract=productContract(a.state.paidAt,quote.schedule);
 const next:Account={...a.state,schedule:quote.schedule,extraPlans:plans,contract,contractHash:await textHash(contract),acceptedAt:a.state.acceptedAt||o.acceptedAt,fitAcknowledgedAt:a.state.fitAcknowledgedAt||o.acceptedAt};
 await saveAccount(a,next);
 const pricing={baseAmount:stage.baseAmount??stage.amount,extrasAmount:stage.extrasAmount||0,items:quote.items,catalogueVersion:catalogue.version};
 await db().prepare("INSERT INTO reservation_payments(id,queue_number,stage,provider,amount,status,request_json,provider_reference,provider_payment_id,created_at,expires_at,paid_at) VALUES(?,?,'order','stripe',?,'paid',?,?,?,?,?,?) ON CONFLICT DO NOTHING")
  .bind(id,queue,stage.amount,JSON.stringify({orderNow:true,pricing}),session.id||null,session.payment_intent||null,now,now,now).run();
 await safeFunnelSignal('product_paid',id,a.customer_email,'',{stage:'order',amount:stage.amount,queue});
 const later=next.schedule.filter(s=>!['reservation','order'].includes(s.id));
 await queueMail('reservation-'+queue+'-order-now',queue,a.customer_email,'Your Tekoto order is confirmed: first payment received',[
  'Thank you. Your first payment of '+money(9900+stage.amount)+' is confirmed and your Tekoto order has started.',
  'Order #'+queue+'. Payment reference: '+(session.payment_intent||session.id),
  ...(quote.items.length?['Extras: '+quote.items.map(x=>x.title+' ('+money(x.price)+')').join(', ')]:[]),
  'Order total: '+money(quote.orderTotal)+' including VAT.',
  'Your remaining payments:\n'+later.map(s=>s.label+': '+money(s.amount)+' by '+date(s.dueAt!)).join('\n'),
  'Estimated delivery: '+date(next.window.date)+' ('+next.window.month+'), provided each payment is made on time. Later payments are not taken automatically; we send you each request.',
  '----------\n\nYOUR ORDER TERMS\n\n'+contract+'\n\nAccepted: '+next.acceptedAt+'\nSHA-256: '+next.contractHash+'\n\nCANCELLATION FORM (OPTIONAL)\n'+cancellationNotice
 ].join('\n\n'),{hi:a.customer_name,action:['Open your account','https://tekoto.com/my-tekoto/order?queue='+queue]});
}

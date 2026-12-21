import {catalogue,quoteExtras,savedPayment,type ExtraPlan} from './extras-core';
import {env} from 'cloudflare:workers';
import {db,paypalLiveToken} from './checkout';
import {account,payments,progress,saveAccount,money,date,type Payment,type Account,type Stage} from './reservation-account';
import {queueMail} from './mail-jobs';
import {cancellationNotice} from './product-agreement';
import {safeFunnelSignal} from './email-funnel';
const stripe='https://api.stripe.com/v1/checkout/sessions/',paypal='https://api-m.paypal.com/v2/checkout/orders/';
export function payable(s:Account,all:Payment[],refund:boolean,at=Date.now(),requestedStage?:string):Stage{
 if(refund)throw Error('Payments are on hold while your cancellation or refund is reviewed.');
 const p=progress(s,all,at);if(p.missed)throw Error('A payment deadline has passed. Contact Tekoto to reconfirm your delivery window before paying.');
 if(!p.next)throw Error('All product payments are confirmed.');
 if(requestedStage){const requested=s.schedule.slice(1).find(stage=>stage.id===requestedStage);if(!requested)throw Error('Choose a valid payment stage.');if(p.done.has(requested.id))throw Error('This payment is already confirmed.');return requested;}return p.next;
}
function tag(p:Payment){return `tekoto-reservation:${p.queue_number}:${p.stage}:${p.id}`;}
async function stripeLookup(id:string){const r=await fetch(stripe+encodeURIComponent(id),{headers:{Authorization:'Bearer '+env.STRIPE_LIVE_SECRET_KEY},signal:AbortSignal.timeout(15000)});const data=await r.json() as any;if(!r.ok)throw Error('Card checkout status could not be verified. Do not pay again.');return data;}
async function paypalLookup(id:string,bearer:string){const r=await fetch(paypal+encodeURIComponent(id),{headers:{Authorization:'Bearer '+bearer},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('PayPal status could not be verified. Do not pay again.');return await r.json() as any;}
export async function recordReservationPayment(session:{id?:string;client_reference_id?:string;payment_status?:string;amount_total?:number;currency?:string;payment_intent?:string},at?:number){
 const match=/^tekoto-reservation:(\d+):(order|production|shipment|handover):([a-f0-9-]{36})$/.exec(session.client_reference_id||'');
 if(!match||session.payment_status!=='paid'||session.currency!=='gbp'||!session.payment_intent||!session.id)throw Error('Product payment is not verified');
 const p=await db().prepare('SELECT * FROM reservation_payments WHERE id=? AND queue_number=? AND stage=? AND provider=\'stripe\'').bind(match[3],Number(match[1]),match[2]).first<Payment>();
 if(!p||p.provider_reference!==session.id||p.amount!==session.amount_total)throw Error('Payment does not match the saved checkout.');
 return markPaid(p,session.payment_intent,at);
}
async function markPaid(p:Payment,reference:string,at=Date.now()){
 const a=await account(p.queue_number);if(!a||!a.state.acceptedAt)throw Error('Accepted product terms are required.');
 const stage=a.state.schedule.find(s=>s.id===p.stage);if(!stage||stage.amount!==p.amount)throw Error('Payment amount does not match your schedule.');
 const {pricing}=savedPayment(p.request_json,p.amount);
 if(pricing.baseAmount!==(stage.baseAmount??stage.amount)||pricing.extrasAmount!==(stage.extrasAmount||0))throw Error('Payment allocation needs review.');
 const when=new Date(Number.isFinite(at)&&at<=Date.now()+60000?at:Date.now()).toISOString();
 if(Date.parse(when)<Date.parse(a.state.paidAt))throw Error('Payment time precedes the reservation.');
 await db().prepare("UPDATE reservation_payments SET status='paid',provider_payment_id=?,paid_at=CASE WHEN paid_at IS NULL OR paid_at>? THEN ? ELSE paid_at END WHERE id=? AND (provider_payment_id IS NULL OR provider_payment_id=?)").bind(reference,when,when,p.id,reference).run();
 const saved=await db().prepare('SELECT * FROM reservation_payments WHERE id=?').bind(p.id).first<Payment>();if(saved?.provider_payment_id!==reference)throw Error('Payment reference needs review.');
 // Confirm the addendum against a verified receipt, including a replacement
 // checkout created after the original provider session expired.
 for(let attempt=0;attempt<3;attempt++){
  const current=await account(p.queue_number);if(!current)throw Error('Your account needs review.');
  const plans=(current.state.extraPlans||[]).map(plan=>!plan.confirmedAt&&plan.allocations.some(x=>x.stage===p.stage&&x.amount>0)&&plan.items.every(item=>pricing.items.some(x=>x.id===item.id))?{...plan,confirmedAt:when,paymentId:p.id}:plan);
  if(plans.every((plan,i)=>plan===(current.state.extraPlans||[])[i]))break;
  try{await saveAccount(current,{...current.state,extraPlans:plans});break;}catch(error){if(attempt===2)throw error;}
 }
 const remaining=progress(a.state,await payments(p.queue_number));
 const nextMessage=remaining.missed?'A payment deadline was missed. Contact Tekoto to reconfirm the delivery window.':remaining.next?'Your next payment is '+money(remaining.next.amount)+' by '+date(remaining.next.dueAt!)+'.':'All system payments have been received. We will arrange delivery separately.';
 const part=({order:'first',production:'second',shipment:'third',handover:'final'}[p.stage]||'product')+' instalment';
 const body=['Your '+money(p.amount)+' Tekoto payment is confirmed. Thank you.',nextMessage,'Reservation #'+p.queue_number+' · '+part+' ('+stage.label+')','Payment reference: '+reference,'System portion: '+money(pricing.baseAmount)+' · Extras portion: '+money(pricing.extrasAmount),...(pricing.items.length?['Your added extras: '+pricing.items.map(x=>x.title+' ('+money(x.price)+' including VAT)').join('; '),'Order total including extras: '+money(a.state.schedule.reduce((sum,x)=>sum+x.amount,0))]:[]),'Payment deadline: no later than '+date(stage.dueAt!), 'Original reservation date: '+date(a.state.paidAt),'Later deadlines stay anchored to the original reservation. No further payment was charged.','If a payment arrived after its deadline, the delivery window needs reconfirmation.'].join('\n\n');
 await queueMail('reservation-'+p.queue_number+'-'+p.stage+'-receipt',p.queue_number,a.customer_email,'Payment received: your Tekoto '+part+' receipt',body,{hi:a.customer_name,action:['View your payment schedule and receipts','https://tekoto.com/my-tekoto/order?queue='+p.queue_number]});
 await safeFunnelSignal('product_paid',p.id,a.customer_email,'',{stage:p.stage,amount:p.amount,queue:p.queue_number});
 return p.queue_number;
}
export async function reconcileReservationPayment(queue:number,id:string,sessionId?:string,token?:string){
 const p=await db().prepare('SELECT * FROM reservation_payments WHERE id=? AND queue_number=?').bind(id,queue).first<Payment>();if(!p?.provider_reference)throw Error('Payment checkout not found.');
 if(p.provider==='stripe'){
  if(sessionId!==p.provider_reference)throw Error('Checkout reference does not match.');
  const s=await stripeLookup(p.provider_reference);if(s.payment_status==='paid')return p.status==='paid';return false;
 }
 if(token!==p.provider_reference)throw Error('PayPal reference does not match.');
 const bearer=await paypalLiveToken();let order=await paypalLookup(p.provider_reference,bearer);
 if(order.status==='APPROVED'){
  const a=await account(queue),stage=a?.state.schedule.find(s=>s.id===p.stage);
  if(!a||!stage||(a.refund_status&&a.refund_status!=='none')||a.refund_requested_at||Date.now()>Date.parse(stage.dueAt!))throw Error('This payment window has closed. Nothing further was captured. Contact Tekoto.');
  await fetch(paypal+encodeURIComponent(p.provider_reference)+'/capture',{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json','PayPal-Request-Id':p.id+'-capture'},body:'{}',signal:AbortSignal.timeout(20000)});
  order=await paypalLookup(p.provider_reference,bearer);
 }
 const units=order.purchase_units,capture=units?.[0]?.payments?.captures?.find((c:any)=>c.status==='COMPLETED');
 if(order.status!=='COMPLETED')return false;
 if(units?.length!==1||units[0].custom_id!==tag(p)||capture?.amount?.currency_code!=='GBP'||capture.amount.value!==(p.amount/100).toFixed(2)||!capture.id)throw Error('PayPal payment could not be verified. Do not pay again.');
 await markPaid(p,capture.id,Date.parse(capture.create_time));return true;
}
export async function startReservationPayment(queue:number,email:string,provider:'stripe'|'paypal',input:{stage:string;agree:boolean;fit:boolean;contractHash:string;extras?:string[];catalogueVersion?:string;revision?:number},origin:string){
 let a=await account(queue,email);if(!a)throw Error('Your reservation was not found.');
 let all=await payments(queue),stage=payable(a.state,all,!!((a.refund_status&&a.refund_status!=='none')||a.refund_requested_at),Date.now(),input.stage);
 if(stage.id!=='order'&&!all.some(p=>p.stage==='order'&&p.status==='paid'))throw Error('Complete your first product payment before paying later instalments.');
 const submitted=input.extras||[];
 if(submitted.length&&(stage.id!=='order'||all.some(payment=>payment.stage==='order'&&payment.status==='paid')))throw Error('Optional extras can only be chosen with your first product payment.');
 if(submitted.length&&input.catalogueVersion!==catalogue.version)throw Error('The extras catalogue has changed. Refresh and review the current prices.');
 // Keep one open checkout per account. This and the account revision prevent
 // concurrent stages from allocating the same extra or changing an open amount.
 let active=all.find(p=>['creating','open'].includes(p.status));
 if(active?.provider_reference){
  if(active.provider==='stripe'){
   const status=await stripeLookup(active.provider_reference);
   if(status.status==='complete'||status.payment_status==='paid')throw Error('Your payment is processing. Refresh your account; do not pay again.');
   if(status.status==='expired'){await db().prepare("UPDATE reservation_payments SET status='closed' WHERE id=? AND status='open'").bind(active.id).run();active=undefined;}
   else if(status.status!=='open')throw Error('Your checkout needs review. Do not pay again.');
  }else{
   const status=await paypalLookup(active.provider_reference,await paypalLiveToken());
   if(status.status==='COMPLETED')throw Error('Your PayPal payment is processing. Do not pay again.');
   if(status.status==='VOIDED'){await db().prepare("UPDATE reservation_payments SET status='closed' WHERE id=? AND status='open'").bind(active.id).run();active=undefined;}
  }
 }
 const prior=a.state.checkoutDraft,priorPayment=prior?await db().prepare('SELECT * FROM reservation_payments WHERE id=? AND queue_number=?').bind(prior.id,queue).first<Payment>():null;
 let draft=prior&&(!priorPayment||['creating','open'].includes(priorPayment.status))?prior:undefined;
 if(active&&active.stage!==stage.id||draft&&draft.stage!==stage.id)throw Error('Complete or resume your open instalment checkout before starting another payment.');
 if(active&&active.provider!==provider||draft&&draft.provider!==provider)throw Error('A '+((active?.provider||draft?.provider)==='stripe'?'card':'PayPal')+' checkout is already open for this payment. Resume that payment method to avoid paying twice.');
 const retryIds=draft?.addedIds||[];
 if((active||draft)&&submitted.length&&!(submitted.length===retryIds.length&&submitted.every(id=>retryIds.includes(id))))throw Error('Your checkout amounts are already saved. Resume this payment before adding more extras.');
 if(!active&&!draft){
  if(submitted.length&&input.revision!==a.revision)throw Error('Your account changed. Refresh and review the revised schedule before adding extras.');
  const quote=quoteExtras(a.state.schedule,['reservation',...all.filter(p=>p.status==='paid').map(p=>p.stage)],a.state.extraPlans||[],submitted);
  const expires=Math.min(Date.now()+86400000,Date.parse(stage.dueAt!));if(expires-Date.now()<1800000)throw Error('Please contact Tekoto: there is less than 30 minutes left in this payment window.');
  const now=new Date().toISOString(),id=crypto.randomUUID(),plans=[...(a.state.extraPlans||[])];
  const extraPlan:ExtraPlan|undefined=quote.items.length?{id,items:quote.items,allocations:quote.allocations,acceptedAt:now,catalogueVersion:catalogue.version}:undefined;
  if(extraPlan)plans.push(extraPlan);
  if(!a.state.acceptedAt&&(stage.id!=='order'||!input.agree||!input.fit||input.contractHash!==a.state.contractHash))throw Error('Confirm the loading space and payload, and accept the product terms before paying.');
  const wasAccepted=!!a.state.acceptedAt;
  draft={id,stage:stage.id,provider,amount:quote.schedule.find(s=>s.id===stage.id)!.amount,createdAt:now,expiresAt:new Date(expires).toISOString(),addedIds:submitted};
  const next:Account={...a.state,schedule:quote.schedule,extraPlans:plans,checkoutDraft:draft,acceptedAt:a.state.acceptedAt||now,fitAcknowledgedAt:a.state.fitAcknowledgedAt||now};
  await saveAccount(a,next);
  if(!wasAccepted)await queueMail('reservation-'+queue+'-accepted',queue,email,'Your Tekoto order terms: your accepted copy to keep','You have accepted your Tekoto product-order terms. Your copy is below to keep.\n\nYour next step: complete your first instalment in your account. Your order starts when that payment is verified.\n\n----------\n\n'+next.contract+'\n\nAccepted: '+next.acceptedAt+'\nSHA-256: '+next.contractHash+'\n\nCANCELLATION FORM (OPTIONAL)\n'+cancellationNotice,{hi:a.customer_name,action:['Open your account','https://tekoto.com/my-tekoto/order?queue='+queue]});
  if(extraPlan)await queueMail('reservation-'+queue+'-extras-'+id,queue,email,'Your Tekoto extras are added: your updated payment schedule',['Your extras are added to your order. Your updated payment schedule is below.',extraPlan.items.map(x=>x.title+': '+money(x.price)+' including VAT').join('\n'),'Total system and extras: '+money(quote.orderTotal),...next.schedule.map(x=>x.label+': '+money(x.amount)+(x.dueAt?' · No later than '+date(x.dueAt):' · already paid')),'Only the selected instalment is charged now. Later instalments are not automatic charges.','Your original system terms and price remain unchanged. These optional extras are added to your order.'].join('\n\n'),{hi:a.customer_name,action:['View your account','https://tekoto.com/my-tekoto/order?queue='+queue]});
  a=await account(queue,email);if(!a)throw Error('Your account needs review.');stage=a.state.schedule.find(x=>x.id===stage.id)!;
 }
 if(active?.checkout_url)return active.checkout_url;
 if(!active){
  if(!draft)throw Error('Your payment draft needs review.');
  if(Date.now()>Date.parse(draft.expiresAt)-1800000){
   // A draft without a provider checkout can safely receive a new provider expiry.
   const expires=Math.min(Date.now()+86400000,Date.parse(stage.dueAt!));if(expires-Date.now()<1800000)throw Error('Contact Tekoto to reconfirm your payment window.');
   draft={...draft,expiresAt:new Date(expires).toISOString()};await saveAccount(a,{...a.state,checkoutDraft:draft});
  }
  const {id}=draft,ref=`tekoto-reservation:${queue}:${stage.id}:${id}`,back=origin+'/my-tekoto/order?queue='+queue;
  const payload=provider==='stripe'?{mode:'payment','line_items[0][price_data][currency]':'gbp','line_items[0][price_data][unit_amount]':String(stage.amount),'line_items[0][price_data][product_data][name]':`Tekoto #${queue} — ${stage.label}${stage.extrasAmount?' including extras':''}`,'line_items[0][quantity]':'1',customer_email:email,client_reference_id:ref,success_url:back+'&rp='+id+'&session_id={CHECKOUT_SESSION_ID}',cancel_url:back,expires_at:String(Math.floor(Date.parse(draft.expiresAt)/1000))}:{intent:'CAPTURE',purchase_units:[{custom_id:ref,description:`Tekoto #${queue} — ${stage.label}${stage.extrasAmount?' including extras':''}`,amount:{currency_code:'GBP',value:(stage.amount/100).toFixed(2)}}],application_context:{return_url:back+'&rp='+id,cancel_url:back,user_action:'PAY_NOW',shipping_preference:'NO_SHIPPING'}};
  const saved={providerPayload:payload,pricing:{baseAmount:stage.baseAmount??stage.amount,extrasAmount:stage.extrasAmount||0,items:(a.state.extraPlans||[]).filter(plan=>plan.allocations.some(x=>x.stage===stage.id&&x.amount>0)).flatMap(plan=>plan.items),catalogueVersion:catalogue.version}};
  await db().prepare("INSERT INTO reservation_payments(id,queue_number,stage,provider,amount,status,request_json,created_at,expires_at) VALUES(?,?,?,?,?,'creating',?,?,?) ON CONFLICT DO NOTHING").bind(id,queue,stage.id,provider,stage.amount,JSON.stringify(saved),draft.createdAt,draft.expiresAt).run();
  active=await db().prepare("SELECT * FROM reservation_payments WHERE queue_number=? AND stage=? AND status IN ('creating','open','paid')").bind(queue,stage.id).first<Payment>()||undefined;
 }
 if(!active||active.provider!==provider||active.status==='paid'||active.amount!==stage.amount)throw Error('Your payment changed. Refresh before continuing.');
 const providerPayload=savedPayment(active.request_json,active.amount).payload;
 let ref:string,url:string;
 if(provider==='stripe'){
  if(!env.STRIPE_LIVE_SECRET_KEY)throw Error('Card checkout is temporarily unavailable.');
  const r=await fetch(stripe,{method:'POST',headers:{Authorization:'Bearer '+env.STRIPE_LIVE_SECRET_KEY,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':active.id},body:new URLSearchParams(providerPayload),signal:AbortSignal.timeout(20000)});const d=await r.json() as any;if(!r.ok||!d.id||!d.url)throw Error('Card checkout could not be opened. Retry the same payment method; do not pay twice.');ref=d.id;url=d.url;
 }else{
  const bearer=await paypalLiveToken(),r=await fetch(paypal,{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json','PayPal-Request-Id':active.id},body:JSON.stringify(providerPayload),signal:AbortSignal.timeout(20000)}),d=await r.json() as any;ref=d.id;url=d.links?.find((l:any)=>l.rel==='approve')?.href;if(!r.ok||!ref||!url)throw Error('PayPal checkout could not be opened. Retry the same payment method; do not pay twice.');
 }
 const u=new URL(url);if(u.protocol!=='https:'||!(provider==='stripe'?u.hostname==='checkout.stripe.com':u.hostname==='www.paypal.com'))throw Error('Provider checkout could not be confirmed.');
 await db().prepare("UPDATE reservation_payments SET provider_reference=?,checkout_url=?,status='open' WHERE id=? AND status='creating'").bind(ref,url,active.id).run();return url;
}

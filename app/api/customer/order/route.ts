import { postcode } from '../../../../lib/product-agreement';
import { env } from 'cloudflare:workers';
import { customerEmail } from '../../../../lib/customer-auth';
import { db,json } from '../../../../lib/checkout';
import { csrfOkay } from '../../../../lib/admin';
import { getOrder,saveOrder,payableStage } from '../../../../lib/order-workflow';
import { instalments,londonDeadline,londonDay } from '../../../../lib/order-schedule';
import { queueMail } from '../../../../lib/mail-jobs';
import { dimensionConfirmation,orderQueue } from '../../../../lib/fit-confirmation';

export async function POST(request:Request){
 const email=await customerEmail(request);if(!email)return json({error:'Customer sign-in required'},401);if(!csrfOkay(request))return json({error:'Invalid origin'},403);
 const f=await request.formData(),queue=orderQueue(f.get('queue')),action=f.get('action');
 if(!queue||!['accept','accept_and_pay','pay','haulage_quote'].includes(String(action)))return json({error:'Invalid order action'},400);
 const row=await db().prepare("SELECT a.selection_json,s.refund_status,s.refund_requested_at,s.first_paid_at,s.second_paid_at,s.final_paid_at FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number WHERE q.queue_number=? AND lower(a.customer_email)=? AND a.mode='live'").bind(queue,email).first<{selection_json:string;refund_status:string|null;refund_requested_at:string|null;first_paid_at:string|null;second_paid_at:string|null;final_paid_at:string|null}>();
 if(!row||row.refund_status||row.refund_requested_at)return json({error:'Active customer order required'},403);
 if(JSON.parse(row.selection_json).reservationOfferVersion)return json({error:'Use the payment controls in your current reservation account.'},409);
 try{
 let {state:s,revision}=await getOrder(queue);
 if(action==='haulage_quote'){
   if(!s.separateHaulage||s.localDeliveryAt||(s.readyStock?(!s.offerAt||(!s.finalPaid&&(!s.firstDue||s.firstDue<londonDay()))):(!s.finalPaid||!s.clearanceAt)))throw Error('Haulage quotes are available once a UK stock offer is current, or after clearance and final batch payment, before collection');
   const code=postcode(f.get('postcode')),access=String(f.get('access')||'').trim();
   if(!code||access.length>500)return json({error:'Enter a UK postcode and an access note of no more than 500 characters.'},400);
   if(!s.haulageRequest){s.haulageRequest={postcode:code,access,at:new Date().toISOString()};await saveOrder(queue,s,revision);}
   const saved=s.haulageRequest;
   await queueMail('order-'+queue+'-haulage-request',queue,'info@tekoto.com','Haulier quote requested · Tekoto #'+queue,'Postcode: '+saved.postcode+'\nAccess notes: '+(saved.access||'None')+'\nCustomer: '+email+'\nQuote only. Do not book or charge without customer acceptance.');
   return Response.redirect(new URL('/my-tekoto/order?queue='+queue+'#haulage',request.url),303);
 }
 if(!s.firstPaid&&!dimensionConfirmation(JSON.parse(row.selection_json)))throw Error('Confirm your van dimensions before your first product payment');
 if(action==='accept'||action==='accept_and_pay'){
   if(s.firstPaid||row.first_paid_at||!s.offerAt||!s.contract||!s.firstDue||!s.contractHash||f.get('contract_hash')!==s.contractHash||f.get('agree')!=='on')throw Error('Review the current written offer and dimensions before continuing');
   if(s.firstDue!<new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'}))throw Error('Offer expired; contact Tekoto before paying');
   if(!s.acceptedAt){s.acceptedAt=new Date().toISOString();s.acceptedHash=s.contractHash;await saveOrder(queue,s,revision);}
   await queueMail(`order-${queue}-accepted`,queue,email,'Your accepted Tekoto product offer',`${s.contract}\n\nAccepted at: ${s.acceptedAt}\nSHA-256: ${s.acceptedHash}`);
   if(action==='accept')return Response.redirect(new URL(`/my-tekoto/order?queue=${queue}`,request.url),303);
   ({state:s,revision}=await getOrder(queue));
 }
 const stage=payableStage(s);if(!stage||!s.totalPence)throw Error('No payment is available until its conditions are met');
 if(f.get('stage')!==stage||(action==='accept_and_pay'&&stage!=='first')||row[stage==='first'?'first_paid_at':stage==='second'?'second_paid_at':'final_paid_at'])throw Error('This instalment is not available for payment');
 if(stage==='first'&&s.firstDue!<new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'}))throw Error('Offer expired; contact Tekoto');
 if(stage==='second'&&s.secondCustomerDue!<new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'}))throw Error('The second-payment deadline has passed. Contact Tekoto to reconfirm the delivery batch before paying.');
 if(!env.STRIPE_LIVE_SECRET_KEY)throw Error('Secure card payment unavailable');
 const existing=s.paymentSessions?.[stage];
 if(existing?.id.startsWith('cs_')){
   const r=await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(existing.id)}`,{headers:{Authorization:`Bearer ${env.STRIPE_LIVE_SECRET_KEY}`}});const data=await r.json() as {url?:string;status?:string};
   if(!r.ok)throw Error('Checkout status could not be verified; do not pay again');
   if(data.status==='open'&&data.url)return Response.redirect(data.url,303);
   if(data.status==='complete')throw Error('Payment is processing; refresh your order, do not pay again');
   if(data.status!=='expired')throw Error('Checkout status could not be verified; do not pay again');
 }
 const due=stage==='first'?s.firstDue:stage==='second'?s.secondCustomerDue:null;
 const expires=due?Math.min(Date.now()+86400000,londonDeadline(due)):Date.now()+86400000;
 if(expires-Date.now()<1800000)throw Error('Too close to the payment deadline to create a safe checkout. Contact Tekoto.');
 const amount=instalments(s.totalPence,s.readyStock)[stage],id=existing?.id.startsWith('creating-')?existing.id.slice(9):crypto.randomUUID();
 const origin=new URL(request.url).origin;
 let body=new URLSearchParams({mode:'payment','line_items[0][price_data][currency]':'gbp','line_items[0][price_data][unit_amount]':String(amount),'line_items[0][price_data][product_data][name]':`Tekoto product order #${queue} — ${s.readyStock?'ready-stock balance':stage+' instalment'}`,'line_items[0][quantity]':'1',customer_email:email,client_reference_id:`tekoto-order:${queue}:${stage}:${id}`,success_url:`${origin}/my-tekoto/order?queue=${queue}&session_id={CHECKOUT_SESSION_ID}`,cancel_url:`${origin}/my-tekoto/order?queue=${queue}`});
 body.set('expires_at',String(Math.floor(expires/1000)));
 if(existing?.id.startsWith('creating-')){if(!existing.request)throw Error('Checkout requires individual review');body=new URLSearchParams(existing.request);}
 else{s.paymentSessions={...s.paymentSessions,[stage]:{id:'creating-'+id,amount,request:Object.fromEntries(body)}};await saveOrder(queue,s,revision);}
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:`Bearer ${env.STRIPE_LIVE_SECRET_KEY}`,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':id},body});const data=await r.json() as {id?:string;url?:string};
 if(!r.ok||!data.id||!data.url)throw Error('Checkout needs support review; no new payment session confirmed');
 const current=await getOrder(queue);if(current.state.paymentSessions?.[stage]?.id===data.id)return Response.redirect(data.url,303);if(current.state.paymentSessions?.[stage]?.id!=='creating-'+id)throw Error('Order changed during checkout; contact Tekoto');
 current.state.paymentSessions[stage]={id:data.id,amount};await saveOrder(queue,current.state,current.revision);
 return Response.redirect(data.url,303);
 }catch(e){const msg=e instanceof Error?e.message:'Order needs review';
   if(request.headers.get('accept')?.includes('text/html')){const to=new URL('/my-tekoto/order',request.url);to.searchParams.set('queue',String(queue));to.searchParams.set('issue',/processing|do not pay again/i.test(msg)?'processing':/checkout|card payment/i.test(msg)?'checkout':'review');return Response.redirect(to,303);}
   return json({error:msg},409);}
}

import {owner,csrfOkay,audit} from '../../../../lib/admin';
import {db,json} from '../../../../lib/checkout';
import {ensureGoogleQueuePurchase,validateGooglePurchase,sendGoogleTrackingCheck} from '../../../../lib/google-purchase';
export async function POST(request:Request){
 const user=await owner();if(!user)return json({error:'Owner sign-in required'},403);if(!csrfOkay(request))return json({error:'Invalid origin'},403);
 const form=await request.formData(),queue=Number(form.get('queue')),action=form.get('action');
 if(action==='probe'){try{return json(await sendGoogleTrackingCheck());}catch(e){return json({error:e instanceof Error?e.message:'Needs review'},409);}}
 if(!Number.isSafeInteger(queue)||queue<13)return json({error:'Invalid queue'},400);
 const entry=await db().prepare("SELECT q.attempt_id,q.paid_at,c.customer_email,c.selection_json,a.refund_status FROM live_queue_entries q JOIN checkout_attempts c ON c.id=q.attempt_id LEFT JOIN live_queue_admin a ON a.queue_number=q.queue_number WHERE q.queue_number=? AND c.mode='live'").bind(queue).first<{attempt_id:string;paid_at:string;customer_email:string;selection_json:string;refund_status:string|null}>();
 if(!entry)return json({error:'Verified payment not found'},404);
 try{
  if(action==='report-verified'){
   if(queue!==14||entry.attempt_id!=='290bbccd-8da0-4fd2-a0ab-cc37cdd9976f'||form.get('report')!=='confirmed')return json({error:'Exact report confirmation required'},403);
   const detail='GA4 Transactions report independently verified on 2026-11-18: 2026-11-17, transaction 290bbccd-8da0-4fd2-a0ab-cc37cdd9976f, one purchase, GBP 99. Original browser receipt; no recovery sent.';
   await db().prepare("INSERT INTO tracking_deliveries(id,attempt_id,provider,status,detail,updated_at) VALUES(?,?,'google','report_verified',?,?) ON CONFLICT DO NOTHING").bind(`google-${entry.attempt_id}`,entry.attempt_id,detail,new Date().toISOString()).run();
   await audit(queue,user.email,'google_original_report_verified',{transactionId:entry.attempt_id,reportDate:'2026-11-17',amount:99,currency:'GBP',reportingEventSent:false});
   return json({queue,status:'report_verified',reportingEventSent:false,moneyMoved:false});
  }
  let selected:Record<string,unknown>={};try{selected=JSON.parse(entry.selection_json);}catch{}
  const validationContext={analyticsConsent:true,marketingConsent:false,googleMeasurement:{clientId:`${crypto.getRandomValues(new Uint32Array(1))[0]}.${Math.floor(Date.now()/1000)}`,sessionId:String(Math.floor(Date.parse(entry.paid_at)/1000))}};
  if(action==='validate'){await validateGooglePurchase(entry.attempt_id,{...selected,...validationContext},entry.paid_at);await audit(queue,user.email,'google_purchase_payload_validated',{reportingEventSent:false});return json({queue,validationMessages:[],reportingEventSent:false,moneyMoved:false});}
  if(action!=='recover'||queue!==14||entry.customer_email.toLowerCase()!=='sami.samiee@gmail.com'||form.get('consent')!=='confirmed'||entry.refund_status)return json({error:'Recovery is restricted to the owner’s consented queue #14 purchase'},403);
  const previous=await db().prepare("SELECT details_json FROM admin_audit WHERE queue_number=? AND action='google_purchase_recovery_authorised' ORDER BY created_at DESC LIMIT 1").bind(queue).first<{details_json:string}>();
  const context=previous?JSON.parse(previous.details_json):{...validationContext,consentRecordedAt:new Date().toISOString(),consentSource:'owner-confirmed recovery; original checkout did not retain analytics consent or Google client ID'};
  if(!previous)await audit(queue,user.email,'google_purchase_recovery_authorised',context);
  const result=await ensureGoogleQueuePurchase(entry.attempt_id,context);return json({queue,...result,moneyMoved:false,originalTransactionId:entry.attempt_id,originalPaidAt:entry.paid_at,originalVisitAttributionAvailable:false});
 }catch(e){return json({error:e instanceof Error?e.message:'Needs review',moneyMoved:false},409);}
}

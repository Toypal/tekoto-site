import {readOrderNow} from './order-now';
import {env} from 'cloudflare:workers';

const measurementId='G-35WEBWHDRC';
const endpoint='https://region1.google-analytics.com';
function database(){if(!env.DB)throw Error('Tracking database unavailable');return env.DB;}
export function googleContext(selected:Record<string,unknown>){
 const analyticsConsent=selected.analyticsConsent===true;
 const supplied=selected.googleMeasurement && typeof selected.googleMeasurement==='object'?selected.googleMeasurement as Record<string,unknown>:{};
 return {analyticsConsent,consentVersion:'v2',consentRecordedAt:analyticsConsent?new Date().toISOString():null,
  googleMeasurement:analyticsConsent?{clientId:/^\d{1,20}\.\d{1,20}$/.test(String(supplied.clientId||''))?String(supplied.clientId):null,sessionId:/^\d{1,16}$/.test(String(supplied.sessionId||''))?String(supplied.sessionId):null}:null};
}
export function googlePurchasePayload(attemptId:string,selection:Record<string,unknown>,paidAt:string){
 const ctx=selection.googleMeasurement as {clientId?:string;sessionId?:string}|undefined;
 if(selection.analyticsConsent!==true)throw Error('Analytics consent was not recorded');
 if(!/^\d{1,20}\.\d{1,20}$/.test(ctx?.clientId||''))throw Error('Google client ID was not recorded');
 const paid=Date.parse(paidAt);if(!Number.isFinite(paid)||paid>Date.now()+60000||Date.now()-paid>72*60*60*1000)throw Error('Payment is outside Google’s 72-hour recovery window');
 return {client_id:ctx!.clientId,timestamp_micros:paid*1000,consent:{ad_user_data:selection.marketingConsent===true?'GRANTED':'DENIED',ad_personalization:selection.marketingConsent===true?'GRANTED':'DENIED'},events:[{name:'purchase',params:{transaction_id:attemptId,currency:'GBP',value:(readOrderNow(selection as Record<string,unknown>)?.amountPence??9900)/100,session_id:ctx?.sessionId||String(Math.floor(paid/1000)),engagement_time_msec:1,page_location:'https://tekoto.com/checkout-result',campaign_variant:selection.campaignVariant==='B'?'B':'A',experiment_id:'spring-message-v1',items:[{item_id:'tekoto-queue-place',item_name:'Tekoto refundable queue place',price:99,quantity:1}]}}]};
}
async function googleRequest(body:unknown,validate:boolean){
 if(!env.GA4_API_SECRET)throw Error('Google server-side key is not configured');
 const response=await fetch(`${endpoint}/${validate?'debug/':''}mp/collect?measurement_id=${measurementId}&api_secret=${encodeURIComponent(env.GA4_API_SECRET)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(validate?{...body as object,validation_behavior:'ENFORCE_RECOMMENDATIONS'}:body),signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error(`Google ${validate?'validation':'collection'} HTTP ${response.status}`);
 if(validate){const result=await response.json() as {validationMessages?:{validationCode?:string}[]};if(!Array.isArray(result.validationMessages)||result.validationMessages.length)throw Error(`Google payload validation failed: ${result.validationMessages?.map(m=>m.validationCode).join(',')||'invalid response'}`);}
 return response.status;
}
export async function validateGooglePurchase(attemptId:string,selection:Record<string,unknown>,paidAt:string){return googleRequest(googlePurchasePayload(attemptId,selection,paidAt),true);}
export async function sendGoogleTrackingCheck(){
 const now=Math.floor(Date.now()/1000),verificationId=crypto.randomUUID();
 const payload={client_id:`${crypto.getRandomValues(new Uint32Array(1))[0]}.${now}`,consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},events:[{name:'tekoto_tracking_check',params:{verification_id:verificationId,session_id:now,engagement_time_msec:1,page_location:'https://tekoto.com/admin/google-tracking'}}]};
 await googleRequest(payload,true);const http=await googleRequest(payload,false);
 return {verificationId,eventName:'tekoto_tracking_check',http,purchaseEventSent:false,moneyMoved:false};
}
export async function ensureGoogleQueuePurchase(attemptId:string,recovery?:Record<string,unknown>){
 const db=database();
 const paid=await db.prepare('SELECT q.paid_at,c.selection_json,a.refund_status FROM live_queue_entries q JOIN checkout_attempts c ON c.id=q.attempt_id LEFT JOIN live_queue_admin a ON a.queue_number=q.queue_number WHERE q.attempt_id=? AND c.mode=\'live\'').bind(attemptId).first<{paid_at:string;selection_json:string;refund_status:string|null}>();
 if(!paid)return {status:'unpaid'};
 let selection:Record<string,unknown>={};try{selection=JSON.parse(paid.selection_json);}catch{}
 if(recovery)selection={...selection,...recovery};
 if(paid.refund_status&&paid.refund_status!=='none')return {status:'refunded'};
 let payload:ReturnType<typeof googlePurchasePayload>;
 try{payload=googlePurchasePayload(attemptId,selection,paid.paid_at);}catch(e){return {status:selection.analyticsConsent===true?'missing_context':'consent_not_recorded',detail:e instanceof Error?e.message:'Invalid context'};}
 if(!env.GA4_API_SECRET)return {status:'not_configured'};
 const id=`google-${attemptId}`,now=new Date().toISOString();
 const claim=await db.prepare("INSERT INTO tracking_deliveries(id,attempt_id,provider,status,detail,updated_at) VALUES(?,?,'google','sending','Awaiting Google validation and collection',?) ON CONFLICT DO NOTHING").bind(id,attemptId,now).run();
 if(!claim.meta.changes){const previous=await db.prepare('SELECT status,detail FROM tracking_deliveries WHERE id=?').bind(id).first<{status:string;detail:string}>();return previous||{status:'review_required'};}
 try{
  await googleRequest(payload,true);
  const http=await googleRequest(payload,false);
  const detail=`Validated purchase; collection HTTP ${http}; GBP 99; transaction ${attemptId}. Transport accepted; verify receipt in GA4.`;
  await db.prepare("UPDATE tracking_deliveries SET status='transport_accepted',detail=?,updated_at=? WHERE id=?").bind(detail,new Date().toISOString(),id).run();
  return {status:'transport_accepted',detail};
 }catch(e){const detail=e instanceof Error?e.message:'Google delivery needs review';await db.prepare("UPDATE tracking_deliveries SET status='review_required',detail=?,updated_at=? WHERE id=?").bind(detail,new Date().toISOString(),id).run();return {status:'review_required',detail};}
}

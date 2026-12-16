import {db} from './checkout';
import {funnelLive,queueFunnelSignal,dispatchFunnel} from './email-funnel';
import {contactKey} from './contact-identity';
import {digest} from './funnel-core';
import {audienceReview,provider,providerReview} from './launch-review';
import {deliveryLedger,isOpeningReceipt,noteBrochureDelivery,priorBrochureDelivery} from './brochure-delivery';

// Read actual opening-email receipts in bounded pages, never infer a delivery
// from campaign membership, a preview or an unrelated email.
export async function reconcileOpeningReceipts(){
 await deliveryLedger();const database=db();
 const cached=await database.prepare('SELECT created_at FROM funnel_staging WHERE id=?').bind('review:opening-receipts').first<{created_at:string}>();
 if(cached&&Date.now()-Date.parse(cached.created_at)<30000)return 0;
 const saved=await database.prepare("SELECT mailbox FROM brochure_mailboxes WHERE status='sent'").all<{mailbox:string}>(),already=new Set(saved.results.map(r=>contactKey(r.mailbox)));
 const metrics=await provider('metrics','GET',undefined,true),metric=metrics.data.find((m:any)=>m.attributes.name==='Received Email');
 if(!metric)throw Error('Opening delivery metric unavailable');
 let path='events?filter='+encodeURIComponent('and(equals(metric_id,"'+metric.id+'"),greater-or-equal(datetime,2026-12-06T00:00:00Z))')+'&include=profile&fields[profile]=email&page[size]=1000&sort=-datetime';
 let matched=0;
 for(let page=0;path&&page<10;page++){
  const r=await provider(path,'GET',undefined,true),profiles=new Map<string,string>((r.included||[]).filter((p:any)=>p.type==='profile').map((p:any)=>[p.id,p.attributes.email]));
  for(const event of r.data){
   if(!isOpeningReceipt(event.attributes.event_properties||{}))continue;
   const email=profiles.get(event.relationships?.profile?.data?.id),at=Date.parse(event.attributes.datetime);
   if(!email||!Number.isFinite(at))throw Error('Opening receipt profile or date missing');
   if(!already.has(contactKey(email))){await noteBrochureDelivery(email,at,'klaviyo',event.id);already.add(contactKey(email));}matched++;
  }
  path=r.links?.next?new URL(r.links.next).pathname.replace('/api/','')+new URL(r.links.next).search:'';
  if(path&&page===9)throw Error('Opening receipts exceed the bounded review limit');
 }
 await database.prepare('INSERT INTO funnel_staging(id,provider_id,created_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET provider_id=excluded.provider_id,created_at=excluded.created_at').bind('review:opening-receipts',JSON.stringify({matched}),new Date().toISOString()).run();
 return matched;
}
export async function reconcileWebsiteFollowups(){
 if(!funnelLive())throw Error('Enable the approved follow-up integration first');
 const receipts=await reconcileOpeningReceipts(),review=await audienceReview(),proof=await providerReview(),suppressed=new Set(proof.suppressedMailboxes as string[]);
 const contacts=[...review.candidates,...review.held.filter(c=>c.reason==='Brochure already sent by website')].filter(c=>c.marketingConfirmed&&!suppressed.has(c.email));
 const delivered=await db().prepare("SELECT mailbox,delivered_at FROM brochure_mailboxes WHERE status='sent'").all<{mailbox:string;delivered_at:number}>(),known=new Map(delivered.results.map(r=>[contactKey(r.mailbox),r.delivered_at]));
 const existing=await db().prepare("SELECT email,status FROM funnel_outbox WHERE kind='brochure_delivered'").all<{email:string;status:string}>(),queued=new Map(existing.results.map(r=>[contactKey(r.email),r.status]));
 const seen=new Set<string>();let awaitingReceipt=0,individualChecks=0;
 for(const c of contacts){
  const key=contactKey(c.email);if(seen.has(key))continue;seen.add(key);
  let at=known.get(key);
  // The account-wide event export can lag an individual profile's activity.
  // Check a bounded set of recent missing receipts through the proven profile
  // history path before postponing their follow-up enrolment until another run.
  if(!at&&individualChecks<3){individualChecks++;at=await priorBrochureDelivery(key)||undefined;}
  if(!at){awaitingReceipt++;continue;}
  if(queued.has(key)&&queued.get(key)!=='suppressed')continue;
  await queueFunnelSignal('brochure_delivered',key,c.email,c.name,{source:c.sources.join(' + '),permission_basis:c.permission,already_delivered:true,brochure_received_at:new Date(at).toISOString()});
  // These jobs were stopped before a provider event was created. Reconsider
  // only mailboxes that now have permission, a receipt and no provider opt-out.
  await db().prepare("UPDATE funnel_outbox SET status='pending',attempts=0,updated_at=? WHERE id=? AND status='suppressed'").bind(new Date().toISOString(),'brochure_delivered:brochure-nurture-v1:'+await digest(key)).run();
 }
 const result=await dispatchFunnel(12),jobs=await db().prepare("SELECT status,COUNT(*) n FROM funnel_outbox WHERE kind='brochure_delivered' GROUP BY status").all<{status:string;n:number}>();
 const pending=jobs.results.filter(r=>['pending','retry','sending'].includes(r.status)).reduce((n,r)=>n+r.n,0),sent=jobs.results.find(r=>r.status==='sent')?.n||0;
 return {eligibleMailboxes:seen.size,openingReceiptsRead:receipts,followupEventsDeliveredThisPass:result.processed,followupEventsSentTotal:sent,remainingEvents:pending,awaitingOpeningReceipt:awaitingReceipt,remaining:pending,note:'Stable once-per-mailbox events start the existing five-email sequence. Brochures and prior follow-ups are not repeated; unsubscribes and customer holds are retained.'};
}

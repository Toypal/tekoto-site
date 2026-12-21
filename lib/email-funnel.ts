import {contactKey} from './contact-identity';
import {contactPhone} from './contact-phone';
import {env,waitUntil} from 'cloudflare:workers';
import {db} from './checkout';
import {queueMail} from './mail-jobs';
import {calSigningKey,provider} from './launch-review';
import {active,calBooking,digest,normalEmail,validCalSignature,marketingEligible,type Booking} from './funnel-core';
export type FunnelJob={id:string;kind:string;email:string;name:string;payload_json:string;status:string;attempts:number};
export function funnelLive(){return active(env.TEKOTO_FUNNEL_MODE);}
export async function ensureBookingPhones(){await db().prepare('CREATE TABLE IF NOT EXISTS funnel_booking_phones(uid TEXT PRIMARY KEY,phone TEXT NOT NULL)').run();}
export async function queueFunnelSignal(kind:string,id:string,email:string,name='',payload:Record<string,unknown>={}){
 if(!funnelLive())return false;
 const address=normalEmail(email);if(!address)return false;
 if(kind==='support_received')await db().prepare('INSERT INTO funnel_contact_holds(email,hold,reason,updated_at) VALUES(?,1,?,?) ON CONFLICT(email) DO UPDATE SET hold=1,reason=excluded.reason,updated_at=excluded.updated_at').bind(address,'Customer question requires a reply',new Date().toISOString()).run();
 await db().prepare("INSERT INTO funnel_outbox(id,kind,email,name,payload_json,status,updated_at) VALUES(?,?,?,?,?,'pending',?) ON CONFLICT DO NOTHING")
 .bind(kind==='brochure_delivered'?'brochure_delivered:brochure-nurture-v1:'+await digest(contactKey(address)):kind+':'+id,kind,address,name.slice(0,100),JSON.stringify(payload),new Date().toISOString()).run();return true;
}
export async function safeFunnelSignal(kind:string,id:string,email:string,name='',payload:Record<string,unknown>={}){
 try{const queued=await queueFunnelSignal(kind,id,email,name,payload);if(queued)scheduleFunnelDispatch();return queued;}catch{console.error('Tekoto email integration needs review');return false;}
}
export function scheduleFunnelDispatch(){
 if(!funnelLive()||!env.TEKOTO_KLAVIYO_API_KEY)return;
 // Existing outbox leases and stable event IDs protect concurrent callbacks.
 // The bounded task does not delay brochure delivery or a payment response.
 waitUntil(dispatchFunnel().catch(()=>console.error('Tekoto email event delivery needs review')));
}
export async function holdSalesEmails(email:string,reason:string){
 const address=normalEmail(email);if(!address)throw Error('Valid customer email required');
 await db().prepare('INSERT INTO funnel_contact_holds(email,hold,reason,updated_at) VALUES(?,1,?,?) ON CONFLICT(email) DO UPDATE SET hold=1,reason=excluded.reason,updated_at=excluded.updated_at').bind(address,reason.slice(0,300),new Date().toISOString()).run();
 await safeFunnelSignal('support_received','hold-'+Date.now(),address,'',{reason:'Owner marked an email reply for follow-up'});
}
export async function contactState(email:string){
 const database=db(),key=contactKey(email),same=(address:string)=>contactKey(address)===key;
 const [leads,paid,calls,holds,meta,tally,earlier]=await Promise.all([
 database.prepare('SELECT email,verified_at,stopped_at,selection_json FROM website_brochure_leads').all<{email:string;verified_at:number|null;stopped_at:number|null;selection_json:string}>(),
 database.prepare("SELECT a.customer_email email FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id WHERE a.mode='live'").all<{email:string}>(),
 database.prepare("SELECT email FROM funnel_bookings WHERE status='booked' AND COALESCE(outcome,'')=''").all<{email:string}>(),
 database.prepare('SELECT email,hold,reason FROM funnel_contact_holds').all<{email:string;hold:number;reason:string}>(),
 database.prepare('SELECT email,phone FROM meta_form_leads').all<{email:string;phone:string}>(),
 database.prepare('SELECT email,phone FROM tally_form_leads').all<{email:string;phone:string}>(),
 database.prepare('SELECT email FROM catalogue_requests').all<{email:string}>()
 ]);
 const own=leads.results.filter(r=>same(r.email)),hold=holds.results.find(r=>same(r.email)&&r.hold);
 const numbers=[...meta.results,...tally.results,...leads.results.map(r=>{let phone='';try{phone=JSON.parse(r.selection_json||'{}').phone||''}catch{}return {email:r.email,phone}})];
 const ownNumbers=new Set(numbers.filter(r=>same(r.email)).map(r=>contactPhone(r.phone)).filter(Boolean));
 const phoneConflict=numbers.some(r=>r.email&&!same(r.email)&&ownNumbers.has(contactPhone(r.phone)));
 const ownerConfirmed=[...meta.results,...tally.results,...earlier.results].some(r=>same(r.email));
 const state={confirmed:own.some(r=>!!r.verified_at)||ownerConfirmed,stopped:own.some(r=>!!r.stopped_at),paid:paid.results.some(r=>same(r.email)),callPending:calls.results.some(r=>same(r.email)),manualHold:!!hold,sharedPhone:phoneConflict};
 const sources=[...(meta.results.some(r=>same(r.email))?['Meta']:[]),...(own.length?['Website']:[]),...(tally.results.some(r=>same(r.email))?['Tally']:[])];
 return {...state,permissionBasis:ownerConfirmed?'Owner confirmed imported enquiry permission on 8 December 2026':'Website email confirmation',eligible:marketingEligible(state),source:sources.join(' + ')||'Website',reason:hold?.reason||''};
}
export async function receiveCal(request:Request){
 // Booking capture is independent of campaign sending. Signed updates can be
 // verified during review without sending owner/customer emails or profile events.
 if(!request.headers.get('content-type')?.includes('application/json'))return new Response('JSON required',{status:415});
 if(Number(request.headers.get('content-length')||0)>65536)return new Response('Payload too large',{status:413});
 const raw=await request.text();if(raw.length>65536)return new Response('Payload too large',{status:413});
 if(!await validCalSignature(raw,request.headers.get('x-cal-signature-256'),await calSigningKey()))return new Response('Invalid signature',{status:401});
 let parsed:ReturnType<typeof calBooking>;try{
 const input=JSON.parse(raw),known=input.triggerEvent==='BOOKING_NO_SHOW_UPDATED'&&typeof input.payload?.bookingUid==='string'?await db().prepare('SELECT * FROM funnel_bookings WHERE uid=?').bind(input.payload.bookingUid).first<Booking>():null;
 parsed=calBooking(input,known||undefined);
 }catch{return new Response('Booking payload needs review',{status:422})}
 const id=await digest(raw),b=parsed.booking,database=db(),now=new Date().toISOString();
 await database.prepare("INSERT INTO funnel_inbox(id,trigger_event,booking_uid,email,created_at,status) VALUES(?,?,?,?,?,'pending') ON CONFLICT DO NOTHING").bind(id,parsed.event,b.uid,b.email,now).run();
 const receipt=await database.prepare('SELECT status FROM funnel_inbox WHERE id=?').bind(id).first<{status:string}>();
 if(receipt?.status==='processed')return Response.json({received:true,duplicate:true});
 const retired=await database.prepare('SELECT uid FROM funnel_retired_bookings WHERE uid=?').bind(b.uid).first();
 if(retired){await database.prepare("UPDATE funnel_inbox SET status='processed' WHERE id=?").bind(id).run();return Response.json({received:true,updated:false});}
 // Older updates cannot resurrect cancelled bookings or overwrite a reschedule.
 if(b.previous_uid){
 await database.prepare('INSERT INTO funnel_retired_bookings(uid,replaced_by,retired_at) VALUES(?,?,?) ON CONFLICT DO NOTHING').bind(b.previous_uid,b.uid,b.provider_updated_at).run();
 await database.prepare("UPDATE funnel_bookings SET status='cancelled',provider_updated_at=?,updated_at=? WHERE uid=? AND provider_updated_at<=?").bind(b.provider_updated_at,now,b.previous_uid,b.provider_updated_at).run();
 }
 const saved=await database.prepare(`INSERT INTO funnel_bookings(uid,email,name,start_at,end_at,timezone,status,previous_uid,provider_updated_at,manage_url,updated_at)
 VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET email=excluded.email,name=excluded.name,start_at=excluded.start_at,end_at=excluded.end_at,status=excluded.status,previous_uid=excluded.previous_uid,provider_updated_at=excluded.provider_updated_at,manage_url=excluded.manage_url,updated_at=excluded.updated_at
 WHERE excluded.provider_updated_at>funnel_bookings.provider_updated_at OR (excluded.provider_updated_at=funnel_bookings.provider_updated_at AND excluded.status='cancelled')
 RETURNING uid`).bind(b.uid,b.email,b.name,b.start_at,b.end_at,b.timezone,b.status,b.previous_uid,b.provider_updated_at,b.manage_url,now).first();
 if(saved){
 if(b.phone){await ensureBookingPhones();await database.prepare('INSERT INTO funnel_booking_phones(uid,phone) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET phone=excluded.phone').bind(b.uid,b.phone).run();}
 const label=parsed.event==='BOOKING_RESCHEDULED'?'Appointment rescheduled':b.status==='cancelled'?'Appointment cancelled':b.status==='no_show'?'Missed appointment':'New appointment';
 await database.prepare('INSERT INTO funnel_attention(id,title,body,href,created_at) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING').bind('cal:'+id,label+' · '+b.name,new Date(b.start_at).toLocaleString('en-GB',{timeZone:'Europe/London'}),'/admin/email-flow#booking-'+b.uid,now).run();
 await queueFunnelSignal('booking_updated',id,b.email,b.name,{booking_uid:b.uid,event:parsed.event});
 if(funnelLive()){let phone=b.phone;if(!phone){await ensureBookingPhones();phone=(await database.prepare('SELECT phone FROM funnel_booking_phones WHERE uid=?').bind(b.uid).first<{phone:string}>())?.phone;}
 await queueMail('cal-owner-'+id,0,'info@tekoto.com','Tekoto '+label.toLowerCase(),[b.name,b.email,'Phone: '+(phone||'not provided'),new Date(b.start_at).toLocaleString('en-GB',{timeZone:'Europe/London'}),'Duration: 15 minutes','Manage: https://tekoto.com/admin/email-flow#booking-'+b.uid].join('\n'));}
 }
 await database.prepare("UPDATE funnel_inbox SET status='processed' WHERE id=?").bind(id).run();
 return Response.json({received:true,updated:!!saved,paused:!funnelLive()});
}
async function klaviyo(path:string,method:string,body:unknown,deadline:number){
 const remaining=deadline-Date.now();if(remaining<1000)throw Error('dispatch_budget');
 const r=await fetch('https://a.klaviyo.com/api/'+path,{method,headers:{Authorization:'Klaviyo-API-Key '+env.TEKOTO_KLAVIYO_API_KEY,revision:'2026-10-15','Content-Type':'application/vnd.api+json',Accept:'application/vnd.api+json'},body:JSON.stringify(body),signal:AbortSignal.timeout(Math.min(8000,remaining))});
 if(!r.ok)throw Error('klaviyo_'+r.status);return r;
}
export async function dispatchFunnel(batchSize=3){
 if(!funnelLive()||!env.TEKOTO_KLAVIYO_API_KEY)return {paused:true,processed:0};
 const database=db(),now=new Date().toISOString(),stale=new Date(Date.now()-10*60000).toISOString(),deadline=Date.now()+24000;
 const limit=Math.min(12,Math.max(1,Math.floor(batchSize)));
 const jobs=await database.prepare("SELECT * FROM funnel_outbox WHERE (status IN ('pending','retry') OR (status='sending' AND lease_at<?)) AND attempts<8 ORDER BY updated_at LIMIT ?").bind(stale,limit).all<FunnelJob>();
 let processed=0;
 const deliver=async(j:FunnelJob)=>{
 if(!funnelLive()||deadline-Date.now()<2000)return;
 const claimed=await database.prepare("UPDATE funnel_outbox SET status='sending',attempts=attempts+1,lease_at=? WHERE id=? AND (status IN ('pending','retry') OR (status='sending' AND lease_at<?)) RETURNING id").bind(now,j.id,stale).first();if(!claimed)return;
 try{
 const s=await contactState(j.email),providerAddress=contactKey(j.email);
 if(j.kind==='brochure_delivered'&&!s.eligible){await database.prepare("UPDATE funnel_outbox SET status='suppressed',updated_at=? WHERE id=?").bind(now,j.id).run();return;}
 // A booked call awaiting its outcome pauses nurture; cancellation clears the call flag,
 // while consent, reservation and owner holds still decide whether nurture resumes.
 const data=JSON.parse(j.payload_json),properties={tekoto_source:s.source,tekoto_permission_basis:s.permissionBasis,tekoto_marketing_permission:s.confirmed&&!s.stopped?'confirmed':'not_recorded',tekoto_nurture_paused:!s.eligible,tekoto_reserved:s.paid,tekoto_call_pending:s.callPending,tekoto_call_booked:s.callPending,tekoto_black_friday_deadline:'2027-01-31T23:59:59+00:00',...(j.kind==='brochure_delivered'&&data.already_delivered?{tekoto_brochure_sent:true}:{})};
 // Owner-confirmed permission is explicit provenance, not invented form wording.
 // Provider suppressions and contact opt-outs remain authoritative.
 const imported=await klaviyo('profile-import','POST',{data:{type:'profile',attributes:{email:providerAddress,first_name:j.name.split(/\s+/)[0]||undefined,properties}}},deadline);
 if(j.kind==='brochure_delivered'){
  const profile=await imported.json() as any;
  const list=await database.prepare('SELECT provider_id FROM funnel_staging WHERE id=?').bind('list:brochure-launch').first<{provider_id:string}>();
  if(!list||!profile.data?.id)throw Error('mailing_list_missing');
  await provider('lists/'+list.provider_id+'/relationships/profiles','POST',{data:[{type:'profile',id:profile.data.id}]},true);
 }
 if(j.kind==='unsubscribed')await klaviyo('profile-suppression-bulk-create-jobs','POST',{data:{type:'profile-suppression-bulk-create-job',attributes:{profiles:{data:[{type:'profile',attributes:{email:providerAddress}}]}}}},deadline);
 const metrics:Record<string,string>={brochure_delivered:'Tekoto Brochure Delivered',booking_updated:'Tekoto Appointment Updated',reservation_paid:'Tekoto Reservation Paid',product_paid:'Tekoto Product Payment Received',support_received:'Tekoto Support Requested',unsubscribed:'Tekoto Marketing Unsubscribed',call_outcome:'Tekoto Call Outcome'};
 await klaviyo('events','POST',{data:{type:'event',attributes:{unique_id:j.id,metric:{data:{type:'metric',attributes:{name:metrics[j.kind]||'Tekoto Customer Updated'}}},profile:{data:{type:'profile',attributes:{email:providerAddress}}},properties:{...data,...properties}}}},deadline);
 await database.prepare("UPDATE funnel_outbox SET status='sent',error_code=NULL,updated_at=? WHERE id=?").bind(new Date().toISOString(),j.id).run();processed++;
 }catch(e){await database.prepare("UPDATE funnel_outbox SET status='retry',error_code=?,updated_at=? WHERE id=?").bind(e instanceof Error&&/^klaviyo_\d+$/.test(e.message)?e.message:'transport_error',new Date().toISOString(),j.id).run();}
 };
 for(let offset=0;offset<jobs.results.length&&deadline-Date.now()>=2000;offset+=3)await Promise.all(jobs.results.slice(offset,offset+3).map(deliver));
 return {paused:false,processed};
}
export async function saveCallOutcome(uid:string,outcome:string,notes:string){
 if(!['held','no_show','cancelled','awaiting_reply'].includes(outcome))throw Error('Choose a call outcome');
 const b=await db().prepare('SELECT * FROM funnel_bookings WHERE uid=?').bind(uid).first<Booking>();if(!b)throw Error('Booking not found');
 const now=new Date().toISOString();
 await db().prepare('UPDATE funnel_bookings SET outcome=?,notes=?,updated_at=? WHERE uid=?').bind(outcome,notes.slice(0,3000),now,uid).run();
 // A human review is required before nurture can resume after any call outcome.
 await db().prepare('INSERT INTO funnel_contact_holds(email,hold,reason,updated_at) VALUES(?,1,?,?) ON CONFLICT(email) DO UPDATE SET hold=1,reason=excluded.reason,updated_at=excluded.updated_at').bind(b.email,'Call outcome requires follow-up: '+outcome,now).run();
 await safeFunnelSignal('call_outcome',uid+':'+now,b.email,b.name,{booking_uid:uid,outcome});
}

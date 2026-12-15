import {suppliedFirstName,missingFirstName} from './personalisation';
import {env} from 'cloudflare:workers';
import {db} from './checkout';
import {brochureContacts} from './admin-brochure';
import {contactKey} from './contact-identity';
import {normalEmail,digest} from './funnel-core';
import {funnelEmails,emailHtml} from './email-funnel-content';
import flowDraft from './klaviyo-flow-draft.json';
import brochure from './brochure-document.json';

const revision='brochure-launch-2026-12-06';
async function settings(){await db().prepare('CREATE TABLE IF NOT EXISTS funnel_connection_settings(id TEXT PRIMARY KEY, encrypted_value TEXT NOT NULL, updated_at TEXT NOT NULL)').run();}
async function encryptionKey(){
 if(!env.TEKOTO_MAIL_WEBHOOK_SECRET)throw Error('Private connection storage unavailable');
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('tekoto-private-connections-v1:'+env.TEKOTO_MAIL_WEBHOOK_SECRET));
 return crypto.subtle.importKey('raw',bytes,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
export async function saveReviewKey(value:string){
 requirePaused();if(!/^pk_[A-Za-z0-9_-]{20,200}$/.test(value))throw Error('Check the private Klaviyo key');
 // Verify the exact missing read scopes before retaining this credential.
 for(const route of ['metrics','lists','accounts'])await provider(route,'GET',undefined,true,value);
 await settings();const iv=crypto.getRandomValues(new Uint8Array(12)),encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await encryptionKey(),new TextEncoder().encode(value)));
 await db().prepare('INSERT INTO funnel_connection_settings VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET encrypted_value=excluded.encrypted_value,updated_at=excluded.updated_at').bind('klaviyo-review',JSON.stringify({iv:Array.from(iv),data:Array.from(encrypted)}),new Date().toISOString()).run();
 return 'Private connection saved and verified. All sending remains paused.';
}
async function reviewKey(){await settings();const row=await db().prepare('SELECT encrypted_value FROM funnel_connection_settings WHERE id=?').bind('klaviyo-review').first<{encrypted_value:string}>();if(!row)throw Error('Save the approved limited connection first');const value=JSON.parse(row.encrypted_value);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(value.iv)},await encryptionKey(),new Uint8Array(value.data)));}
export async function calSigningKey(){await settings();const row=await db().prepare('SELECT encrypted_value FROM funnel_connection_settings WHERE id=?').bind('cal-signing').first<{encrypted_value:string}>();if(!row)return env.TEKOTO_CAL_WEBHOOK_SECRET;const value=JSON.parse(row.encrypted_value);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(value.iv)},await encryptionKey(),new Uint8Array(value.data)));}
export async function prepareCalSigning(){
 requirePaused();await settings();const existing=await db().prepare('SELECT id FROM funnel_connection_settings WHERE id=?').bind('cal-signing').first();if(existing)return 'Signing connection already prepared. Copy the private signing key into the existing Cal.com webhook.';
 const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''),iv=crypto.getRandomValues(new Uint8Array(12)),data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await encryptionKey(),new TextEncoder().encode(secret)));
 await db().prepare('INSERT INTO funnel_connection_settings VALUES(?,?,?)').bind('cal-signing',JSON.stringify({iv:Array.from(iv),data:Array.from(data)}),new Date().toISOString()).run();return 'Private Cal.com signing connection prepared. Booking capture does not enable email sending.';
}
function requirePaused(){if(env.TEKOTO_FUNNEL_MODE!=='paused')throw Error('This setup is available only while sending is paused');}
export async function provider(route:string,method='GET',body?:unknown,review=false,key?:string){
 if(!/^[a-z][a-z0-9-]*(?:\/|\?|$)/.test(route)||route.includes('://')||/send-jobs|campaign-message-schedule|campaign-schedule|profile-subscription.*create|bulk-subscription-create|bulk-unsuppress|profile-unsuppression|flow-actions.*status/.test(route))throw Error('Unsupported setup operation');
 const credential=key||(review?await reviewKey():env.TEKOTO_KLAVIYO_API_KEY);if(!credential)throw Error('Klaviyo connection missing');
 const response=await fetch('https://a.klaviyo.com/api/'+route,{method,headers:{Authorization:'Klaviyo-API-Key '+credential,revision:'2026-10-15',Accept:'application/vnd.api+json','Content-Type':'application/vnd.api+json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(16000)});
 const text=await response.text();let data:any={};
 if(text){try{data=JSON.parse(text)}catch{throw Error('Klaviyo '+response.status+': Unexpected response format');}}
 if(!response.ok)throw Error('Klaviyo '+response.status+': '+String(data.errors?.[0]?.detail||'Connection needs checking').slice(0,300));return data;
}
async function remember(id:string,value:unknown){await db().prepare('INSERT INTO funnel_staging(id,provider_id,created_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET provider_id=excluded.provider_id,created_at=excluded.created_at').bind(id,typeof value==='string'?value:JSON.stringify(value),new Date().toISOString()).run();}
async function recalled(id:string){return (await db().prepare('SELECT provider_id FROM funnel_staging WHERE id=?').bind(id).first<{provider_id:string}>())?.provider_id;}
export async function audienceReview(){
 const database=db(),[earlier,website,meta,tally,holds,paid,calls]=await Promise.all([
 database.prepare('SELECT * FROM catalogue_requests').all<any>(),database.prepare('SELECT * FROM website_brochure_leads').all<any>(),database.prepare('SELECT * FROM meta_form_leads').all<any>(),database.prepare('SELECT * FROM tally_form_leads').all<any>(),database.prepare('SELECT email FROM funnel_contact_holds WHERE hold=1').all<{email:string}>(),database.prepare("SELECT a.customer_email email FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id WHERE a.mode='live'").all<{email:string}>(),database.prepare("SELECT email FROM funnel_bookings WHERE status='booked' AND COALESCE(outcome,'')=''").all<{email:string}>()
 ]);
 const contacts=brochureContacts(earlier.results,website.results,meta.results,[],tally.results),blocked=new Set([...holds.results,...paid.results,...calls.results].map(r=>contactKey(r.email)));
 const rows=contacts.map(c=>{const email=contactKey(c.email),reason=!normalEmail(email)?'Invalid email':c.permissionState==='stopped'?'Unsubscribed':/^(info@tekoto\.com|sasa13601361@gmail\.com|test@meta\.com)$/.test(email)?'Owner or test contact':blocked.has(email)?'Customer hold or paid reservation':c.channels.includes('website')&&/^(Sent|Earlier brochure sent)$/.test(c.brochure)?'Brochure already sent by website':'';return {email,name:c.name,sources:c.channels,sourceLeadIds:c.metaSubmissions.map(s=>s.lead_id),permission:c.permission,marketingConfirmed:c.permissionState==='confirmed',reason};});
 return {revision,paused:env.TEKOTO_FUNNEL_MODE==='paused',brochure,sourceRecords:{olderAndCurrentMeta:meta.results.length,tally:tally.results.length,website:website.results.length+earlier.results.length},uniqueContacts:rows.length,candidates:rows.filter(r=>!r.reason),held:rows.filter(r=>r.reason),note:'Owner-confirmed imported enquiry permission is recorded. Unsubscribes, customer holds and paid reservations remain excluded.'};
}
export async function providerReview(){
const result:Record<string,unknown>={paused:env.TEKOTO_FUNNEL_MODE==='paused',checkedAt:new Date().toISOString()};
 for(const route of ['accounts','lists','metrics']){const r=await provider(route,'GET',undefined,true);result[route]=r.data.map((d:any)=>({id:d.id,...(route==='accounts'?{attributes:d.attributes}:{name:d.attributes.name})}));}
 const profiles:any[]=[];let path='profiles?additional-fields[profile]=subscriptions&page[size]=100';
 for(let page=0;page<20&&path;page++){const r=await provider(path);profiles.push(...r.data);path=r.links?.next?new URL(r.links.next).pathname.replace('/api/','')+new URL(r.links.next).search:'';if(page===19&&path)throw Error('Profile review exceeded the bounded page limit');}
 // Keep provider consent/suppression intact, including suppressions under aliases.
 const suppressed=profiles.filter(p=>{const m=p.attributes.subscriptions?.email?.marketing;return m&&(m.consent==='UNSUBSCRIBED'||m.can_receive_email_marketing===false||m.suppression?.length>0)}).map(p=>contactKey(p.attributes.email));
 result.profileNames=Object.fromEntries(profiles.map(p=>[contactKey(p.attributes.email),{id:p.id,firstName:p.attributes.first_name||''}]));result.profileCount=profiles.length;result.profileIndex=Object.fromEntries(profiles.map(p=>[contactKey(p.attributes.email),p.id]));result.suppressedMailboxes=Array.from(new Set(suppressed));await remember('review:provider',result);return result;
}
export async function stageLaunchDraft(){
 requirePaused();const existingCampaign=await recalled('campaign:brochure-launch');if(existingCampaign){const current=await provider('campaigns/'+existingCampaign+'/campaign-messages','GET',undefined,true);if(current.data.some((m:any)=>String(m.attributes?.definition?.status||m.attributes?.status||'draft').toLowerCase()!=='draft'))return 'The brochure campaign is already scheduled or sent. Its content and schedule were left unchanged.';}
 const reviewed=await recalled('review:provider');if(!reviewed)throw Error('Check provider suppressions first');const proof=JSON.parse(reviewed);if(Date.now()-Date.parse(proof.checkedAt)>3600000)throw Error('Refresh provider checks before staging');
 const audience=await audienceReview(),suppressed=new Set(proof.suppressedMailboxes),candidates=audience.candidates.filter(r=>!suppressed.has(r.email));
 const review={...audience,candidates,held:[...audience.held,...audience.candidates.filter(r=>suppressed.has(r.email)).map(r=>({...r,reason:'Klaviyo suppression or unsubscribe'}))],providerCheckedAt:proof.checkedAt};
 await remember('review:audience',review);
 let listId=await recalled('list:brochure-launch');if(!listId){const lists=await provider('lists','GET',undefined,true),prior=lists.data.find((x:any)=>x.attributes.name==='Tekoto · first brochure · PAUSED REVIEW');listId=prior?.id;if(!listId){const r=await provider('lists','POST',{data:{type:'list',attributes:{name:'Tekoto · first brochure · PAUSED REVIEW',opt_in_process:'double_opt_in'}}},true);listId=r.data.id;}await remember('list:brochure-launch',listId);}
 // The list deliberately stays empty until source permissions and the exact recipients are reviewed.
 let templateId=await recalled('template:brochure-launch');const draft=funnelEmails.find(e=>e.id==='01-brochure')!;
 const html=emailHtml({...draft,owner:'Klaviyo',cta:{label:'Open your Tekoto brochure',url:'https://tekoto.com/brochure/Tekoto-Brochure.pdf'}});
 if(!templateId){const r=await provider('templates','POST',{data:{type:'template',attributes:{name:'Tekoto · first brochure · PAUSED REVIEW',editor_type:'CODE',html}}});templateId=r.data.id;await remember('template:brochure-launch',templateId);}else await provider('templates/'+templateId,'PATCH',{data:{type:'template',id:templateId,attributes:{html}}});
 let campaignId=await recalled('campaign:brochure-launch');
 if(!campaignId){const existing=await provider('campaigns','GET',undefined,true),prior=existing.data?.find((x:any)=>x.attributes?.definition?.name==='Tekoto · first brochure · PAUSED REVIEW');campaignId=prior?.id;
 if(!campaignId){const r=await provider('campaigns','POST',{data:{type:'campaign',attributes:{definition:{name:'Tekoto · first brochure · PAUSED REVIEW',builder:'canvas',description:'Brochure first. No sending scheduled. Recipients require final source and suppression review.',send_settings:{send_strategy:'simple',send_timezone:'Europe/London'}},audiences:[{temporary_id:'brochure-audience',name:'Reviewed brochure enquiries',included:[listId]}],messages:[{audience_temporary_id:'brochure-audience',name:'Your Tekoto brochure',throttling_type:'FOR_CAMPAIGNS_AND_FLOWS',variations:[{definition:{name:'Brochure',details:{channel:'email',template_id:templateId,from_email:'info@tekoto.com',from_label:'Tekoto',reply_to_email:'info@tekoto.com',subject:draft.subject,preview_text:draft.preview}}}]}]}}},true);campaignId=r.data.id;}await remember('campaign:brochure-launch',campaignId);}
 const checked=await provider('campaigns/'+campaignId,'GET',undefined,true);await remember('review:campaign',{id:campaignId,checkedAt:new Date().toISOString(),attributes:checked.data.attributes});
 return `First brochure saved as an unscheduled campaign draft. ${candidates.length} unique candidates; ${review.held.length} held. ${await recalled('review:recipient-import')?'Prepared audience membership is saved separately.':'Audience list remains empty pending final recipient review.'} No subscriptions changed and no emails sent.`;
}
export async function stageAudienceBatch(){
 await remember('permission:owner-imported-enquiries-20261208',{confirmedAt:'2026-12-08',basis:'Owner explicitly confirmed that Meta, Tally and website enquiries have permission to join the mailing list and follow-up sequence.',sources:['older Meta sheet','current Meta sheet','Tally','earlier website enquiries'],preserveUnsubscribes:true});
const proof=await providerReview(),suppressed=new Set(proof.suppressedMailboxes as string[]),index=proof.profileIndex as Record<string,string>,review=await audienceReview();
 const contacts=[...review.candidates,...review.held.filter(c=>c.reason==='Brochure already sent by website')].filter(c=>!suppressed.has(c.email));
 const pending=[];for(const c of contacts){const key='profile:mailing-20261208:'+await digest(c.email);if(!await recalled(key))pending.push({c,key});}
 // Bounded, restartable batches. No subscription or event endpoint is called.
 for(let i=0;i<Math.min(pending.length,18);i+=3)await Promise.all(pending.slice(i,i+3).map(async({c,key})=>{
  const properties={tekoto_source:c.sources.join(' + '),tekoto_permission_basis:c.permission,tekoto_nurture_paused:env.TEKOTO_FUNNEL_MODE==='live'?!c.marketingConfirmed:true,tekoto_marketing_permission:c.marketingConfirmed?'confirmed':'not_recorded',tekoto_brochure_request:'Owner confirmed brochure fulfilment and mailing sequence'};
  const existing=index[c.email],names=proof.profileNames as Record<string,{id:string;firstName:string}>,firstName=suppliedFirstName(c.name),attributes={properties,...(firstName&&(!existing||missingFirstName(names[c.email]?.firstName))?{first_name:firstName}:{})};const r=existing?await provider('profiles/'+existing,'PATCH',{data:{type:'profile',id:existing,attributes}},true):await provider('profile-import','POST',{data:{type:'profile',attributes:{email:c.email,...attributes}}},true);
  const id=existing||r.data?.id;if(!id)throw Error('Profile import did not return a reference');await remember(key,id);await remember('profile:launch:'+await digest(c.email),id);
 }));
 const remaining=Math.max(0,pending.length-18);if(remaining)return `Mailing profile update: ${contacts.length-remaining} of ${contacts.length} contacts saved. ${remaining} remain. Existing brochures are not repeated.`;
 let followupId=await recalled('list:follow-up-review');if(!followupId){const lists=await provider('lists','GET',undefined,true),prior=lists.data.find((x:any)=>x.attributes.name==='Tekoto · contacts and follow-up review · PAUSED');followupId=prior?.id;if(!followupId){const r=await provider('lists','POST',{data:{type:'list',attributes:{name:'Tekoto · contacts and follow-up review · PAUSED',opt_in_process:'double_opt_in'}}},true);followupId=r.data.id;}await remember('list:follow-up-review',followupId);}
 const brochureId=await recalled('list:brochure-launch');if(!brochureId)throw Error('Save the first brochure draft before its audience');
 const ids=new Map<string,string>();for(const c of contacts)ids.set(c.email,(await recalled('profile:launch:'+await digest(c.email)))!);
 const brochure=review.candidates.filter(c=>ids.has(c.email)),brochureIds=brochure.map(c=>ids.get(c.email)!);
 for(const [listId,profileIds] of [[followupId,Array.from(ids.values())],[brochureId,brochureIds]] as [string,string[]][]){
  if(profileIds.length)await provider('lists/'+listId+'/relationships/profiles','POST',{data:profileIds.map(id=>({type:'profile',id}))},true);
  const actual=new Set<string>();let path='lists/'+listId+'/profiles?page[size]=100';for(let page=0;page<10&&path;page++){const r=await provider(path,'GET',undefined,true);for(const p of r.data)actual.add(p.id);path=r.links?.next?new URL(r.links.next).pathname.replace('/api/','')+new URL(r.links.next).search:'';}
  const wanted=new Set(profileIds),excess=Array.from(actual).filter(id=>!wanted.has(id));
  if(excess.length){await provider('lists/'+listId+'/relationships/profiles','DELETE',{data:excess.map(id=>({type:'profile',id}))},true);for(const id of excess)actual.delete(id);}
  if(actual.size!==profileIds.length||profileIds.some(id=>!actual.has(id)))throw Error('List membership needs review; sending remains paused');
 }
 const delivery=await openingDeliveryStatus();
 await remember('review:recipient-import',{checkedAt:new Date().toISOString(),brochureList:brochureId,brochureContacts:brochureIds.length,followupReviewList:followupId,followupReviewContacts:ids.size,subscriptionsChanged:false,customEventsSent:0,campaignSending:delivery.campaignStatus,openingFlowStatus:delivery.openingFlowStatus,alreadyDeliveredExcluded:review.held.filter(c=>c.reason==='Brochure already sent by website').length});
 return `Lists verified: ${brochureIds.length} brochure recipients; ${ids.size} contacts in follow-up review. Existing opt-outs retained; no marketing subscriptions changed. ${delivery.openingFlowStatus==='live'?'The Live opening flow sends one brochure to newly added mailboxes; existing members are not backfilled.':'The opening flow is not Live, so list preparation sends no emails.'}`;
}
export async function recipientEstimate(refresh=false){
 requirePaused();const campaignId=await recalled('campaign:brochure-launch');if(!campaignId)throw Error('Save the brochure campaign first');
 const messages=await provider('campaigns/'+campaignId+'/campaign-messages','GET',undefined,true);await remember('review:campaign-message-structure',messages);
 // The legacy recipient-estimation API uses the channel campaign reference.
 // This launch's reference was verified in Klaviyo's brochure web-view URL;
 // it is not the newer omnichannel container or its orchestration message ID.
 const id=campaignId==='01M95TGHMCXZCQJ0FNDQ9FX54P'?'01M95TGHR38NW49NXEMPX3RTFJ':messages.data.length===1?messages.data[0].id:null;
 if(!id)throw Error('Verify the brochure channel reference before recalculation');
 if(refresh){const r=await provider('campaign-recipient-estimation-jobs','POST',{data:{type:'campaign-recipient-estimation-job',id}},true);await remember('review:recipient-estimate-job',{id,status:r.data?.attributes?.status||'queued',checkedAt:new Date().toISOString()});return 'Recipient recalculation requested. No campaign scheduled or emails sent. Read the recipient count when the calculation completes.';}
 const job=await provider('campaign-recipient-estimation-jobs/'+id,'GET',undefined,true),r=await provider('campaign-recipient-estimations/'+id,'GET',undefined,true),count=r.data.attributes.estimated_recipient_count,review=await audienceReview();
 await remember('review:recipient-estimate',{id,status:job.data.attributes.status,estimatedRecipients:count,reviewCandidates:review.candidates.length,checkedAt:new Date().toISOString()});return `Recipient calculation ${job.data.attributes.status}: ${count} estimated recipients; ${review.candidates.length} reviewed brochure candidates. Campaign remains Draft.`;
}
export async function stageMetricFlow(){
 requirePaused();const metrics=await provider('metrics','GET',undefined,true),metric=metrics.data.find((m:any)=>m.attributes.name==='Tekoto Brochure Delivered');
 if(!metric){await provider('events','POST',{data:{type:'event',attributes:{unique_id:'tekoto-owner-connection-check-20261206',metric:{data:{type:'metric',attributes:{name:'Tekoto Brochure Delivered'}}},profile:{data:{type:'profile',attributes:{email:'info@tekoto.com'}}},properties:{tekoto_test:true,tekoto_nurture_paused:true,tekoto_marketing_permission:'not_recorded'}}}});return 'Owner-only connection event accepted. No customer event or email sent. Run this check again to save the metric-triggered Draft flow.';}
 let id=await recalled('flow:production-nurture');if(!id){const existing=await provider('flows'),prior=existing.data.find((f:any)=>f.attributes.name==='Tekoto · brochure follow-ups · PAUSED PRODUCTION');id=prior?.id;
 if(!id){const definition=structuredClone(flowDraft.data.attributes.definition) as any;definition.triggers=[{type:'metric',id:metric.id}];
 for(const a of definition.actions)if(a.type==='send-email'){const ref=a.data.message.template_id.replace('REVIEW_TEMPLATE_',''),saved=await recalled('template:'+ref);if(!saved)throw Error('Save all templates first');a.data.message.template_id=saved;a.data.status='draft';}
 const r=await provider('flows','POST',{data:{type:'flow',attributes:{name:'Tekoto · brochure follow-ups · PAUSED PRODUCTION',definition}}});id=r.data.id;}await remember('flow:production-nurture',id);}
 const r=await provider('flows/'+id+'?additional-fields[flow]=definition');if(r.data.attributes.status!=='draft'||r.data.attributes.definition.actions.some((a:any)=>a.type==='send-email'&&a.data.status!=='draft'))throw Error('Production flow must remain Draft');
 const price=r.data.attributes.definition.actions.find((a:any)=>a.type==='send-email'&&a.data.message.name==='Price and payment plan');if(!price?.data.message.additional_filters)throw Error('Offer expiry filter missing');
 await remember('review:production-flow',{id,checkedAt:new Date().toISOString(),definition:r.data.attributes.definition});return 'Production nurture uses the real brochure-delivered metric, all five messages remain Draft, and the offer-expiry filter is present. No customer enrolled.';
}

export async function stageDailyBrochureFlow(){
 requirePaused();const listId=await recalled('list:brochure-launch'),templateId=await recalled('template:brochure-launch');
 if(!listId||!templateId)throw Error('Prepare the brochure audience and template first');
 let id=await recalled('flow:daily-brochure');
 if(!id){const existing=await provider('flows','GET',undefined,true);id=existing.data.find((f:any)=>f.attributes.name==='Tekoto · new leads · opening brochure')?.id;}
 if(!id){const draft=funnelEmails.find(e=>e.id==='01-brochure')!;
 const definition={triggers:[{type:'list',id:listId}],actions:[{temporary_id:'opening-brochure',type:'send-email',links:{next:null},data:{status:'draft',message:{name:'Your Tekoto brochure',template_id:templateId,from_email:'info@tekoto.com',from_label:'Tekoto',reply_to_email:'info@tekoto.com',subject_line:draft.subject,preview_text:draft.preview,smart_sending_enabled:true,transactional:false}}}],entry_action_id:'opening-brochure',reentry_criteria:{duration:1,unit:'alltime'}};
 const r=await provider('flows','POST',{data:{type:'flow',attributes:{name:'Tekoto · new leads · opening brochure',definition}}},true);id=r.data.id;
 }
 await remember('flow:daily-brochure',id);const r=await provider('flows/'+id+'?additional-fields[flow]=definition','GET',undefined,true);
 const def=r.data.attributes.definition;if(def.triggers?.[0]?.id!==listId||def.actions.filter((a:any)=>a.type==='send-email').length!==1)throw Error('Check the opening brochure flow structure');
 await remember('review:daily-brochure-flow',{id,status:r.data.attributes.status,definition:def,checkedAt:new Date().toISOString()});
 return `Opening brochure flow ${r.data.attributes.status}. Each newly added mailbox can enter once. Do not back-populate existing list members.`;
}

export async function openingDeliveryStatus(){
 const campaignId=await recalled('campaign:brochure-launch'),flowId=await recalled('flow:daily-brochure');
 let flowStatus='not_prepared',campaignStatus='not_prepared';
 if(campaignId){const r=await provider('campaigns/'+campaignId+'/campaign-messages','GET',undefined,true);campaignStatus=String(r.data?.[0]?.attributes?.definition?.status||r.data?.[0]?.attributes?.status||'unknown').toLowerCase();}
 if(flowId){const r=await provider('flows/'+flowId,'GET',undefined,true);flowStatus=r.data.attributes.status;}
 return {campaignId:campaignId||null,campaignStatus,openingFlowId:flowId||null,openingFlowStatus:flowStatus};
}

export async function connectionSummary(){
 await settings();const saved=await db().prepare('SELECT updated_at FROM funnel_connection_settings WHERE id=?').bind('klaviyo-review').first<{updated_at:string}>();
 const proof=await recalled('review:provider');let verifiedAt:string|null=null;
 try{verifiedAt=proof?JSON.parse(proof).checkedAt:null}catch{}
 return {connected:!!saved,savedAt:saved?.updated_at||null,verifiedAt};
}

export async function testOpeningBrochure(){
 requirePaused();const delivery=await openingDeliveryStatus();if(delivery.openingFlowStatus!=='live')throw Error('The opening brochure flow must be Live before this owner-only check');
 const prior=await recalled('review:owner-opening-test');if(prior)return 'The owner-only opening test was already requested. Check its existing delivery; no second request made.';
 const r=await provider('profiles?filter='+encodeURIComponent('equals(email,"info@tekoto.com")'),'GET',undefined,true);if(r.data.length!==1)throw Error('The existing owner profile could not be identified');
 const listId=await recalled('list:brochure-launch');if(!listId)throw Error('Brochure list missing');
 // This uses the same API list-entry path as daily imports. Never subscribe,
 // unsuppress, create a campaign or target a customer from this test endpoint.
 await remember('review:owner-opening-test',{status:'requested',recipient:'info@tekoto.com',profileId:r.data[0].id,flowId:delivery.openingFlowId,requestedAt:new Date().toISOString()});
 await provider('lists/'+listId+'/relationships/profiles','POST',{data:[{type:'profile',id:r.data[0].id}]},true);
 return 'Owner-only list entry accepted for info@tekoto.com. Verify the real delivery before calling this test passed. No customer campaign was repeated.';
}

export async function activateProductionFollowups(){
 const id=await recalled('flow:production-nurture');if(!id)throw Error('Production follow-up flow missing');
 const current=await provider('flows/'+id+'?additional-fields[flow]=definition','GET',undefined,true),definition=current.data.attributes.definition;
 if(definition.reentry_criteria?.unit!=='alltime'||definition.actions.filter((a:any)=>a.type==='send-email').length!==5)throw Error('Verify the once-only five-email follow-up sequence');
 if(!definition.profile_filter||!definition.actions.find((a:any)=>a.type==='send-email'&&a.data.message.name==='Price and payment plan')?.data.message.additional_filters)throw Error('Eligibility or offer-expiry safeguards missing');
 await provider('flows/'+id,'PATCH',{data:{type:'flow',id,attributes:{status:'live'}}},true);
 const result=await provider('flows/'+id+'?additional-fields[flow]=definition','GET',undefined,true);
 if(result.data.attributes.status!=='live'||result.data.attributes.definition.actions.some((a:any)=>a.type==='send-email'&&a.data.status!=='live'))throw Error('Follow-up status could not be verified');
 await remember('review:followups-active',{id,activatedAt:new Date().toISOString(),reentry:'once all time',emails:5});
 return 'The five follow-up emails are Live, once per confirmed mailbox. Existing opt-outs, reservations, calls and customer holds remain respected. The original brochure campaign is unchanged.';
}

export async function reconcilePersonalisation(repair=false){
 const proof=await providerReview(),review=await audienceReview(),names=proof.profileNames as Record<string,{id:string;firstName:string}>,suppressed=new Set(proof.suppressedMailboxes as string[]);
 const contacts=[...review.candidates,...review.held.filter(c=>c.reason==='Brochure already sent by website')].filter(c=>!suppressed.has(c.email));
 let named=0,noSuppliedName=0;const missing:{id:string;name:string}[]=[];
 for(const c of contacts){const profile=names[c.email];if(!profile)continue;if(!missingFirstName(profile.firstName)){named++;continue;}const name=suppliedFirstName(c.name);if(name)missing.push({id:profile.id,name});else noSuppliedName++;}
 let updated=0;const batch=repair?missing.slice(0,24):[];
 for(const profile of batch){await provider('profiles/'+profile.id,'PATCH',{data:{type:'profile',id:profile.id,attributes:{first_name:profile.name}}},true);const checked=await provider('profiles/'+profile.id+'?fields[profile]=first_name','GET',undefined,true);if(checked.data.attributes.first_name!==profile.name)throw Error('First-name update could not be verified');updated++;}
 await remember('review:personalisation',{checkedAt:new Date().toISOString(),eligibleMailboxes:contacts.length,namedBefore:named,missingWithSourceName:missing.length,noSuppliedName,updated,remaining:missing.length-updated});
 return `${contacts.length} eligible mailboxes checked: ${named} already have a first name; ${missing.length} have a supplied name missing in Klaviyo; ${noSuppliedName} have no usable supplied name. ${updated} names repaired and read back; ${missing.length-updated} supplied-name repairs remain. Existing names were preserved. No emails were sent or repeated.`;
}

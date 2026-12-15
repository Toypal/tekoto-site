import {priorBrochureDelivery,claimWebsiteBrochure,noteBrochureDelivery,releaseWebsiteBrochure} from './brochure-delivery';
import {env} from 'cloudflare:workers';
import {db} from './checkout';
import {normalizeEmail} from './verification';
import {contactPhone} from './contact-phone';
import {sendDocumentMail} from './document-mail';
import {safeFunnelSignal} from './email-funnel';
import {funnelEmails} from './email-funnel-content';
export const consentVersion='tekoto-brochure-double-opt-in-2026-12-03';
const base='https://tekoto.com';
type Lead={id:string;email:string;name:string;token_hash:string;unsubscribe_hash:string;expires_at:number;verified_at:number|null;brochure_sent_at:number|null;stopped_at:number|null};
export const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
// Confirmation forms carry an unguessable token and no signed-in authority.
// Browsers can send Origin:null after a strict referrer policy; require same-origin Fetch Metadata in that case.
export function brochureFormOrigin(request:Request){
 const origin=request.headers.get('origin'),target=new URL(request.url).origin;
 if(origin===target)return true;if(origin&&origin!=='null')return false;
 if(request.headers.get('sec-fetch-site')==='same-origin')return true;
 try{return new URL(request.headers.get('referer')||'').origin===target&&request.headers.get('sec-fetch-site')!=='cross-site';}catch{return false;}
}
export async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
async function token(id:string,kind:string){
 if(!env.TEKOTO_MAIL_WEBHOOK_SECRET)throw Error('Email service unavailable');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.TEKOTO_MAIL_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(kind+':'+id+':'+consentVersion))),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function rateLimit(request:Request,prefix:string,maximum:number,period=3600000){
 const now=Date.now(),until=(Math.floor(now/period)+1)*period;
 const key=prefix+':'+await hash(until+':'+(request.headers.get('cf-connecting-ip')||'local'));
 await db().prepare('DELETE FROM catalogue_limits WHERE until_ms < ?').bind(now).run();
 const result=await db().prepare('INSERT INTO catalogue_limits(bucket,until_ms,hits) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<?').bind(key,until,maximum).run();
 return !!result.meta.changes;
}
export async function findLead(raw:string,kind='confirm'):Promise<Lead|null>{
 if(!/^[a-f0-9]{64}$/.test(raw))return null;
 return db().prepare('SELECT * FROM website_brochure_leads WHERE '+(kind==='unsubscribe'?'unsubscribe_hash':'token_hash')+'=?').bind(await hash(raw)).first<Lead>();
}
export async function requestBrochure(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply({message:'Use the form on the Tekoto website.'},403);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return reply({message:'Invalid request.'},415);
 const raw=await request.text();if(raw.length>4096)return reply({message:'Request too large.'},413);
 let input;try{input=JSON.parse(raw)}catch{return reply({message:'Invalid request.'},400)}
 if(!input||typeof input!=='object'||Array.isArray(input))return reply({message:'Invalid request.'},400);
 if(input.website)return reply({sent:true});
 const name=String(input.name||'').trim(),email=normalizeEmail(input.email),phone=contactPhone(input.phone);
 if(!phone)return reply({message:'Enter a phone number, including the country code for numbers outside the UK.'},400);
 if(!name||name.length>100||/[\r\n\x00-\x1f]/.test(name)||!email||String(input.email||'').trim().toLowerCase()!==String(input.emailConfirm||'').trim().toLowerCase()||input.consentVersion!==consentVersion)return reply({message:'Check your name and matching email addresses.'},400);
 if(!await rateLimit(request,'brochure',12))return reply({message:'Please wait before requesting another email.'},429);
 const now=Date.now(),id=crypto.randomUUID(),confirm=await token(id,'confirm'),unsubscribe=await token(id,'unsubscribe');
 const lead=await db().prepare(`INSERT INTO website_brochure_leads(id,email,name,token_hash,unsubscribe_hash,expires_at,requested_at,last_attempt,consent_version,selection_json)
 VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET id=excluded.id,name=excluded.name,token_hash=excluded.token_hash,unsubscribe_hash=excluded.unsubscribe_hash,expires_at=excluded.expires_at,requested_at=excluded.requested_at,last_attempt=excluded.last_attempt,consent_version=excluded.consent_version,selection_json=excluded.selection_json,verification_sent_at=NULL,verified_at=NULL,brochure_sent_at=website_brochure_leads.brochure_sent_at,stopped_at=NULL WHERE website_brochure_leads.last_attempt<=? RETURNING id`)
 .bind(id,email,name,await hash(confirm),await hash(unsubscribe),now+48*3600000,now,now,consentVersion,JSON.stringify({phone,vanLabel:String(input.vanLabel||'').slice(0,300)}),now-60000).first<{id:string}>();
 if(!lead)return reply({message:'Please wait a minute before requesting another confirmation. Check your inbox and spam folder.'},429);
 const body=['Hi '+name.split(/\s+/)[0]+',','','Please confirm your email to receive the Tekoto brochure, layouts and specifications:','',base+'/brochure/confirm?t='+confirm,'','This link expires in 48 hours. Your brochure will be sent after you confirm. You also requested Tekoto product follow-up emails; you can unsubscribe at any time.','If you did not make this request, ignore this message. This email only confirms your brochure request and does not take any payment.','','Tekoto · Heartoid Ltd · info@tekoto.com'].join('\n');
 const sent=await sendDocumentMail(email,'Confirm your email for the Tekoto brochure',body,'brochure-confirm-'+id);
 if(!sent)return reply({message:'We could not send the confirmation email. Please try again in a minute or contact info@tekoto.com.'},503);
 await db().prepare('UPDATE website_brochure_leads SET verification_sent_at=? WHERE id=?').bind(Date.now(),id).run();
 return reply({sent:true,reference:id});
}
export async function sendBrochure(lead:Lead){
 if(lead.stopped_at||!lead.verified_at)return false;
 if(lead.brochure_sent_at){await safeFunnelSignal('brochure_delivered',lead.id,lead.email,lead.name,{consent_version:consentVersion});return true;}
 const prior=await priorBrochureDelivery(lead.email);
 if(prior){await db().prepare('UPDATE website_brochure_leads SET brochure_sent_at=? WHERE id=? AND stopped_at IS NULL').bind(prior,lead.id).run();await safeFunnelSignal('brochure_delivered',lead.id,lead.email,lead.name,{consent_version:consentVersion});return true;}
 const deliveryKey=await claimWebsiteBrochure(lead.email);if(!deliveryKey)return false;
 const confirm=await token(lead.id,'confirm'),unsubscribe=await token(lead.id,'unsubscribe');
 const draft=funnelEmails.find(email=>email.id==='01-brochure')!;
 const body=['Hi '+lead.name.split(/\s+/)[0]+',','',draft.heading,'',...draft.paragraphs.flatMap(paragraph=>[paragraph,'']),draft.cta!.label+':',base+'/api/brochure/download?t='+confirm,'','Unsubscribe: '+base+'/brochure/unsubscribe?t='+unsubscribe,'','Tekoto · Heartoid Ltd · Company 14102802 · info@tekoto.com'].join('\n');
 const sent=await sendDocumentMail(lead.email,draft.subject,body,deliveryKey);
 if(sent){await noteBrochureDelivery(lead.email,Date.now(),'website',lead.id);await db().prepare('UPDATE website_brochure_leads SET brochure_sent_at=? WHERE id=? AND stopped_at IS NULL').bind(Date.now(),lead.id).run();
 await safeFunnelSignal('brochure_delivered',lead.id,lead.email,lead.name,{brochure_url:base+'/api/brochure/download?t='+confirm,consent_version:consentVersion});}
 if(!sent)await releaseWebsiteBrochure(lead.email);
 return sent;
}
export async function confirmBrochure(raw:string){
 const lead=await findLead(raw);if(!lead||lead.stopped_at||(!lead.verified_at&&lead.expires_at<Date.now()))return {ok:false,message:'This confirmation link has expired or is invalid. Request a new one on the Tekoto website.'};
 const now=Date.now();await db().prepare('UPDATE website_brochure_leads SET verified_at=COALESCE(verified_at,?) WHERE id=? AND stopped_at IS NULL').bind(now,lead.id).run();
 lead.verified_at=lead.verified_at||now;
 const sent=await sendBrochure(lead);return {ok:sent,message:sent?'Your email is confirmed and the brochure email has been sent.':'Your email is confirmed, but we could not send your brochure. Use the button to try again.'};
}

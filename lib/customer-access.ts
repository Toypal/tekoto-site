import {env} from 'cloudflare:workers';
import {db} from './checkout';
import {queueMail} from './mail-jobs';
import {createCustomerSession} from './customer-auth';
const hex=(buffer:ArrayBuffer)=>Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');
const digest=async(raw:string)=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)));
export async function ensureReservationAccess(queue:number,attempt:string,email:string,name:string){
 const paid=await db().prepare("SELECT q.queue_number FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number WHERE q.queue_number=? AND q.attempt_id=? AND lower(a.customer_email)=? AND a.mode='live' AND s.refund_requested_at IS NULL AND COALESCE(s.refund_status,'') IN ('','none')").bind(queue,attempt,email.toLowerCase()).first();
 if(!paid||!env.TEKOTO_MAIL_WEBHOOK_SECRET)return false;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.TEKOTO_MAIL_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const raw=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('tekoto-reservation-account-access:'+queue+':'+attempt+':'+email.toLowerCase()))),hash=await digest(raw),now=new Date().toISOString();
 await db().prepare('INSERT INTO customer_access_links(token_hash,queue_number,email,created_at,expires_at) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING').bind(hash,queue,email.toLowerCase(),now,new Date(Date.now()+72*3600000).toISOString()).run();
 return queueMail('reservation-'+queue+'-account-access',queue,email,'Your Tekoto account · secure sign-in link',[
 'Hi '+name.trim().split(/\s+/)[0]+',','','Your private Tekoto account is ready. Your payment receipt is sent separately.','','OPEN YOUR ACCOUNT','https://tekoto.com/my-tekoto/access?t='+raw,'','Select “Open my Tekoto account” on that page to sign in. No password is needed. This link can be used once and expires after 72 hours. Keep it private.','','Your account shows your included two-module system, payment due dates, receipts, and production and delivery updates. Each payment is marked paid when verified.','','Your payment email: '+email,'Reservation #'+queue,'','If this link has expired or you return later, visit https://tekoto.com/my-tekoto and request a new sign-in code using your payment email.','','Tekoto · Heartoid Ltd · info@tekoto.com'
 ].join('\n'));
}
export async function accessLink(raw:string){
 if(!/^[a-f0-9]{64}$/.test(raw))return null;
 return db().prepare("SELECT l.queue_number,l.email,l.expires_at,l.used_at FROM customer_access_links l JOIN live_queue_entries q ON q.queue_number=l.queue_number JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number WHERE l.token_hash=? AND lower(a.customer_email)=l.email AND a.mode='live' AND s.refund_requested_at IS NULL AND COALESCE(s.refund_status,'') IN ('','none')").bind(await digest(raw)).first<{queue_number:number;email:string;expires_at:string;used_at:string|null}>();
}
export async function exchangeAccessLink(raw:string){
 const link=await accessLink(raw);if(!link||link.used_at||Date.parse(link.expires_at)<=Date.now())return null;
 const claim=await db().prepare('UPDATE customer_access_links SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at>?').bind(new Date().toISOString(),await digest(raw),new Date().toISOString()).run();if(!claim.meta.changes)return null;
 return {queue:link.queue_number,token:await createCustomerSession(link.email)};
}

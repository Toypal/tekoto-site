import {env} from 'cloudflare:workers';
import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {db} from './checkout';
import {sendDocumentMail} from './document-mail';
export const adminEmail='info@tekoto.com';
const sessionCookie='__Host-tekoto_admin',pendingCookie='__Host-tekoto_admin_challenge',encoder=new TextEncoder(),verified=new WeakSet<object>();
export type AdminUser={userId:string;email:string;displayName:string;fullName:null};
const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function digest(value:string){return hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)))}
async function codeHash(id:string,code:string){if(!env.TEKOTO_MAIL_WEBHOOK_SECRET)throw Error('Admin email sign-in is unavailable');const key=await crypto.subtle.importKey('raw',encoder.encode(env.TEKOTO_MAIL_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,encoder.encode('tekoto-admin-login-v1:'+id+':'+adminEmail+':'+code)))}
function equal(a:string,b:string){let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0}
function cookieValue(h:Headers,name:string){return h.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''}
export function safeAdminReturn(value:unknown){const text=String(value||'/admin');try{const url=new URL(text,'https://tekoto.invalid');return text.startsWith('/')&&!text.startsWith('//')&&url.origin==='https://tekoto.invalid'&&(url.pathname==='/admin'||url.pathname.startsWith('/admin/'))&&!url.pathname.startsWith('/admin/login')?url.pathname+url.search+url.hash:'/admin'}catch{return '/admin'}}
export const adminChallengeCookie=(id:string)=>`${pendingCookie}=${id}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=600`;
export const clearAdminChallengeCookie=()=>`${pendingCookie}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`;
export const adminSessionCookie=(token:string)=>`${sessionCookie}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800`;
export const clearAdminSessionCookie=()=>`${sessionCookie}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`;
export function pendingAdminChallenge(h:Headers){const id=cookieValue(h,pendingCookie);return /^[0-9a-f-]{36}$/.test(id)?id:''}
export async function adminChallengeActive(h:Headers){const id=pendingAdminChallenge(h);if(!id)return false;return !!await db().prepare('SELECT 1 AS active FROM admin_login_challenges WHERE email=? AND login_id=? AND expires_at>? AND attempts<5').bind(adminEmail,id,new Date().toISOString()).first()}
export async function sendAdminCode():Promise<{id:string;sent:boolean}>{
 if(!env.TEKOTO_MAIL_WEBHOOK_URL||!env.TEKOTO_MAIL_WEBHOOK_SECRET)return {id:'',sent:false};
 const now=Date.now(),iso=new Date(now).toISOString(),existing=await db().prepare('SELECT * FROM admin_login_challenges WHERE email=?').bind(adminEmail).first<{login_id:string;sent_at:string;sends:number;window_started_at:string;expires_at:string;attempts:number}>();
 if(existing&&(now-Date.parse(existing.sent_at)<60000||(now-Date.parse(existing.window_started_at)<3600000&&existing.sends>=5)))return {id:existing.login_id,sent:existing.attempts<5&&Date.parse(existing.expires_at)>now};
 let number:number;do{const bytes=new Uint32Array(1);crypto.getRandomValues(bytes);number=bytes[0]}while(number>=4200000000);const code=String(number%100000000).padStart(8,'0'),id=crypto.randomUUID(),hash=await codeHash(id,code),windowStart=existing&&now-Date.parse(existing.window_started_at)<3600000?existing.window_started_at:iso,sends=windowStart===existing?.window_started_at?existing.sends+1:1;
 const claim=await db().prepare(`INSERT INTO admin_login_challenges(email,login_id,code_hash,expires_at,sent_at,attempts,sends,window_started_at) VALUES(?,?,?,?,?,0,?,?) ON CONFLICT(email) DO UPDATE SET login_id=excluded.login_id,code_hash=excluded.code_hash,expires_at=excluded.expires_at,sent_at=excluded.sent_at,attempts=0,sends=excluded.sends,window_started_at=excluded.window_started_at WHERE admin_login_challenges.sent_at<=? AND (admin_login_challenges.window_started_at<=? OR admin_login_challenges.sends<5)`).bind(adminEmail,id,hash,new Date(now+600000).toISOString(),iso,sends,windowStart,new Date(now-60000).toISOString(),new Date(now-3600000).toISOString()).run();
 if(!claim.meta.changes){const current=await db().prepare('SELECT login_id FROM admin_login_challenges WHERE email=?').bind(adminEmail).first<{login_id:string}>();return {id:current?.login_id||'',sent:!!current}}
 const sent=await sendDocumentMail(adminEmail,'Your Tekoto admin sign-in code',['Tekoto administrator sign-in','','Your one-time admin code is: '+code,'','Enter it only at https://tekoto.com/admin/login. It expires in 10 minutes and can be used once.','This code grants access to private customer, operations and financial records. Do not share it.','If you did not request this code, ignore this email.'].join('\n'),'tekoto-admin-login-'+id);
 if(!sent)await db().prepare('DELETE FROM admin_login_challenges WHERE email=? AND login_id=?').bind(adminEmail,id).run();return {id:sent?id:'',sent};
}
export async function exchangeAdminCode(id:string,code:string){
 if(!/^[0-9a-f-]{36}$/.test(id)||!/^\d{8}$/.test(code))return null;
 const row=await db().prepare('UPDATE admin_login_challenges SET attempts=attempts+1 WHERE email=? AND login_id=? AND attempts<5 AND expires_at>? RETURNING code_hash').bind(adminEmail,id,new Date().toISOString()).first<{code_hash:string}>();if(!row||!equal(row.code_hash,await codeHash(id,code)))return null;
 const used=await db().prepare('UPDATE admin_login_challenges SET code_hash=\'consumed\',expires_at=? WHERE email=? AND login_id=? AND code_hash=?').bind(new Date().toISOString(),adminEmail,id,row.code_hash).run();if(!used.meta.changes)return null;
 const token=crypto.randomUUID()+crypto.randomUUID(),now=new Date().toISOString();await db().prepare('INSERT INTO admin_sessions(token_hash,email,created_at,last_seen_at,expires_at) VALUES(?,?,?,?,?)').bind(await digest(token),adminEmail,now,now,new Date(Date.now()+28800000).toISOString()).run();return token;
}
export async function getAdminUser(request?:Request):Promise<AdminUser|null>{
 const h=request?.headers||await headers(),token=cookieValue(h,sessionCookie);if(!/^[0-9a-f-]{72}$/.test(token))return null;
 const row=await db().prepare('UPDATE admin_sessions SET last_seen_at=? WHERE token_hash=? AND email=? AND expires_at>? AND last_seen_at>? RETURNING token_hash,email').bind(new Date().toISOString(),await digest(token),adminEmail,new Date().toISOString(),new Date(Date.now()-1800000).toISOString()).first<{token_hash:string;email:string}>();if(!row)return null;
 const user:AdminUser={userId:'tekoto-admin:'+row.token_hash,email:row.email,displayName:'Tekoto administrator',fullName:null};verified.add(user);return user;
}
export function isVerifiedAdmin(user:object|null){return !!user&&verified.has(user)}
export async function requireAdminUser(returnTo:string){const user=await getAdminUser();if(user)return user;redirect('/admin/login?return_to='+encodeURIComponent(safeAdminReturn(returnTo)))}
export async function revokeAdminSession(request:Request){const token=cookieValue(request.headers,sessionCookie);if(/^[0-9a-f-]{72}$/.test(token))await db().prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await digest(token)).run()}

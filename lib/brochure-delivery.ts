import {db} from './checkout';
import {contactKey} from './contact-identity';
import {digest} from './funnel-core';
import {provider} from './launch-review';

export async function deliveryLedger(){await db().prepare('CREATE TABLE IF NOT EXISTS brochure_mailboxes(mailbox TEXT PRIMARY KEY,status TEXT NOT NULL,lease_at INTEGER,delivered_at INTEGER,channel TEXT,reference TEXT)').run();}
export function isOpeningReceipt(properties:Record<string,unknown>){
 const refs=new Set(['01M95TGHR38NW49NXEMPX3RTFJ','01M95TGHMCXZCQJ0FNDQ9FX54P','XgKjbZ','URip4T']);
 return Object.values(properties).some(value=>typeof value==='string'&&refs.has(value));
}
export async function noteBrochureDelivery(email:string,at:number,channel:string,reference:string){
 await deliveryLedger();await db().prepare("INSERT INTO brochure_mailboxes(mailbox,status,delivered_at,channel,reference) VALUES(?,'sent',?,?,?) ON CONFLICT(mailbox) DO UPDATE SET status='sent',delivered_at=COALESCE(brochure_mailboxes.delivered_at,excluded.delivered_at),channel=excluded.channel,reference=excluded.reference").bind(contactKey(email),at,channel,reference).run();
}
export async function priorBrochureDelivery(email:string){
 await deliveryLedger();const mailbox=contactKey(email),saved=await db().prepare("SELECT delivered_at FROM brochure_mailboxes WHERE mailbox=? AND status='sent'").bind(mailbox).first<{delivered_at:number}>();if(saved)return saved.delivered_at;
 const web=await db().prepare('SELECT email,brochure_sent_at FROM website_brochure_leads WHERE brochure_sent_at IS NOT NULL').all<{email:string;brochure_sent_at:number}>();const old=web.results.find(r=>contactKey(r.email)===mailbox);
 if(old){await noteBrochureDelivery(mailbox,old.brochure_sent_at,'website','earlier-verified-delivery');return old.brochure_sent_at;}
 const profiles=await provider('profiles?filter='+encodeURIComponent('equals(email,'+JSON.stringify(mailbox)+')'),'GET',undefined,true);if(!profiles.data.length)return null;
 const metrics=await provider('metrics','GET',undefined,true),received=metrics.data.find((m:any)=>m.attributes.name==='Received Email');if(!received)throw Error('Brochure delivery history could not be verified');
 for(const profile of profiles.data){let path='events?filter='+encodeURIComponent('and(equals(profile_id,"'+profile.id+'"),equals(metric_id,"'+received.id+'"))')+'&page[size]=100&sort=-datetime';
  for(let page=0;path&&page<10;page++){const response=await provider(path,'GET',undefined,true);for(const event of response.data){if(isOpeningReceipt(event.attributes.event_properties||{})){const at=Date.parse(event.attributes.datetime);if(!Number.isFinite(at))throw Error('Invalid delivery receipt');await noteBrochureDelivery(mailbox,at,'klaviyo',event.id);return at;}}
   path=response.links?.next?new URL(response.links.next).pathname.replace('/api/','')+new URL(response.links.next).search:'';if(path&&page===9)throw Error('Brochure delivery history exceeded the review limit');
  }
 }
 return null;
}
export async function claimWebsiteBrochure(email:string){
 await deliveryLedger();const key=contactKey(email),now=Date.now();
 await db().prepare("INSERT INTO brochure_mailboxes(mailbox,status,lease_at) VALUES(?,'ready',0) ON CONFLICT DO NOTHING").bind(key).run();
 const row=await db().prepare("UPDATE brochure_mailboxes SET status='sending',lease_at=? WHERE mailbox=? AND (status IN ('ready','retry') OR (status='sending' AND lease_at<?)) RETURNING mailbox").bind(now,key,now-120000).first();
 return row?'brochure-mailbox-v2-'+await digest(key):null;
}
export async function releaseWebsiteBrochure(email:string){await db().prepare("UPDATE brochure_mailboxes SET status='retry' WHERE mailbox=? AND status='sending'").bind(contactKey(email)).run();}

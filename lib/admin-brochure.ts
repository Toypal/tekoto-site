import {contactKey} from './contact-identity';
import {contactPhone} from './contact-phone';
import type {TallyLead} from './tally-leads';
import type {MetaLead} from './meta-leads';
import type {Booking} from './funnel-core';
export type EarlierRequest={email:string;requested_at:number;sent_at:number|null;source:string;variant:string};
export type BrochureSignup={selection_json?:string;name:string;email:string;requested_at:number;verification_sent_at:number|null;verified_at:number|null;brochure_sent_at:number|null;stopped_at:number|null};
export type BrochureContact={key:string;channels:('website'|'meta'|'appointment'|'tally')[];appointments?:Booking[];metaSubmissions:MetaLead[];tallySubmissions?:TallyLead[];emailAliases?:string[];duplicateReview?:boolean;phone:string;van:string;email:string;name:string;requestedAt:number;source:string;brochure:string;permission:string;permissionState:'confirmed'|'pending'|'none'|'stopped'};
// One contact per email, while retaining the consent evidence from each form.
export function brochureContacts(earlier:EarlierRequest[],signups:BrochureSignup[],meta:MetaLead[]=[],bookings:Booking[]=[],tally:TallyLead[]=[]):BrochureContact[]{
 const people=new Map<string,BrochureContact>();
 for(const r of earlier){const email=r.email.trim().toLowerCase();people.set(contactKey(email),{key:email,channels:['website'],metaSubmissions:[],phone:'',van:'',email,name:'',requestedAt:r.requested_at,source:r.source==='gallery'?'Website · photo gallery':r.source==='footer'?'Website · footer':r.source==='exit'?'Website · exit form':'Website · earlier form',brochure:r.sent_at?'Photo catalogue sent · brochure not sent':'Catalogue delivery needs checking',permission:'Brochure only · no further-email opt-in',permissionState:'none'});}
 for(const r of signups){const email=r.email.trim().toLowerCase(),old=people.get(contactKey(email));let details:{phone?:string;vanLabel?:string}={};try{details=JSON.parse(r.selection_json||'{}')}catch{}people.set(contactKey(email),{key:email,channels:['website'],metaSubmissions:[],phone:details.phone||old?.phone||'',van:details.vanLabel||old?.van||'',email,name:r.name,requestedAt:Math.max(r.requested_at,old?.requestedAt||0),source:old?'Website · brochure form and earlier request':'Website · brochure form',brochure:r.brochure_sent_at?'Sent':r.verified_at?'Delivery needs checking':old?.brochure==='Sent'?'Earlier brochure sent':r.stopped_at?'Not sent · unsubscribed':'Awaiting email confirmation',permission:r.stopped_at?'Unsubscribed':r.verified_at?'Confirmed opt-in':'Awaiting email confirmation',permissionState:r.stopped_at?'stopped':r.verified_at?'confirmed':'pending'});}
 for(const r of meta){const email=r.email.trim().toLowerCase(),key=email?contactKey(email):'meta:'+r.lead_id,old=people.get(key),hasWebsite=old?.channels.includes('website')||false;
  people.set(key,{...(old||{key,email,name:r.name,phone:r.phone,van:r.van,requestedAt:Date.parse(r.created_at),source:'Meta form',brochure:'No website brochure request',permission:'Enquiry only · marketing permission not recorded',permissionState:'none' as const,channels:[] as ('website'|'meta')[],metaSubmissions:[]}),name:old?.name||r.name,phone:r.phone||old?.phone||'',van:r.van||old?.van||'',requestedAt:Math.max(old?.requestedAt||0,Date.parse(r.created_at)),source:hasWebsite?'Meta form + '+old!.source:'Meta form',channels:hasWebsite?['website','meta']:['meta'],metaSubmissions:[...(old?.metaSubmissions||[]),r]});
 }
 for(const r of tally){const email=r.email.trim().toLowerCase(),key=contactKey(email),old=people.get(key);
 people.set(key,{...(old||{key,email,name:r.name,phone:r.phone,van:r.van,requestedAt:Date.parse(r.created_at),source:'Tally form',brochure:'No website brochure request',permission:'Tally enquiry · permission review required',permissionState:'none' as const,channels:[],metaSubmissions:[]}),name:old?.name||r.name,phone:old?.phone||r.phone,van:old?.van||r.van,requestedAt:Math.max(old?.requestedAt||0,Date.parse(r.created_at)),channels:Array.from(new Set([...(old?.channels||[]),'tally' as const])),tallySubmissions:[...(old?.tallySubmissions||[]),r],emailAliases:Array.from(new Set([...(old?.emailAliases||[]),old?.email||email,email]))});
 }
 for(const b of bookings){const email=b.email.trim().toLowerCase(),old=people.get(contactKey(email));
 people.set(contactKey(email),old?{...old,channels:Array.from(new Set([...old.channels,'appointment' as const])),appointments:[...(old.appointments||[]),b]}:{key:email,email,name:b.name,phone:'',van:'',requestedAt:Date.parse(b.provider_updated_at),channels:['appointment'],appointments:[b],metaSubmissions:[],source:'Booked consultation',brochure:'No brochure request recorded',permission:'Appointment only · marketing permission not recorded',permissionState:'none'});
 }
 for(const person of people.values()){
 // The owner explicitly confirmed permission for imported enquiries on 8 Dec
 // 2026. Retain this basis separately from a website email confirmation.
 if(person.email && (person.channels.some(c=>c==='meta'||c==='tally')||earlier.some(r=>contactKey(r.email)===contactKey(person.email)))){person.permission='Owner-confirmed mailing permission · 8 December 2026';person.permissionState='confirmed';}
 const matches=signups.filter(r=>contactKey(r.email)===contactKey(person.email));
 if(matches.some(r=>!!r.stopped_at)){person.permission='Unsubscribed';person.permissionState='stopped';}
 person.emailAliases=Array.from(new Set([...earlier,...signups,...meta,...tally,...bookings].filter(r=>r.email&&contactKey(r.email)===contactKey(person.email)).map(r=>r.email.trim().toLowerCase())));
 }
 // Flag shared numbers for review rather than merging different email addresses.
 const phoneKeys=new Map<string,Set<string>>(),phoneKey=(value:string)=>(contactPhone(value)||value).replace(/[^0-9]/g,'');
 for(const person of people.values()){const phone=phoneKey(person.phone);if(phone){const keys=phoneKeys.get(phone)||new Set<string>();keys.add(contactKey(person.email)||person.key);phoneKeys.set(phone,keys);}}
 for(const person of people.values()){const keys=phoneKeys.get(phoneKey(person.phone));person.duplicateReview=!!keys&&keys.size>1;}
 return Array.from(people.values()).sort((a,b)=>b.requestedAt-a.requestedAt);
}

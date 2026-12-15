export const BOOKING_URL='https://cal.com/tekoto-van-camper-consultation/15min?cal.tz=Europe/London';
export const CAL_EVENT_TYPE_ID=8179525;
export const FUNNEL_REVISION='tekoto-email-review-2026-12-04';
export const CAL_TRIGGERS=['BOOKING_CREATED','BOOKING_RESCHEDULED','BOOKING_CANCELLED','BOOKING_REJECTED','BOOKING_NO_SHOW_UPDATED'] as const;
export type Booking={uid:string;email:string;name:string;phone?:string;start_at:string;end_at:string;timezone:string;status:'booked'|'cancelled'|'no_show';previous_uid:string|null;provider_updated_at:string;manage_url:string};
export function active(mode:unknown){return mode==='live';}
export function normalEmail(value:unknown){const s=typeof value==='string'?value.trim().toLowerCase():'';return s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:'';}
export async function digest(raw:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),v=>v.toString(16).padStart(2,'0')).join('');}
export async function validCalSignature(raw:string,signature:string|null,secret:string|undefined){
 if(!secret||secret.length<32||!signature||!/^([a-f0-9]{64})$/.test(signature))return false;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 return crypto.subtle.verify('HMAC',key,Uint8Array.from(signature.match(/../g)!,v=>parseInt(v,16)),new TextEncoder().encode(raw));
}
function date(value:unknown){if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))throw Error('Invalid booking date');return new Date(value).toISOString();}
function uid(value:unknown){if(typeof value!=='string'||!/^[-A-Za-z0-9_]{3,160}$/.test(value))throw Error('Invalid booking reference');return value;}
export function calBooking(input:unknown,known?:Booking):{event:string;booking:Booking}{
 const root=input as any,p=root?.payload,event=root?.triggerEvent;
 if(!CAL_TRIGGERS.includes(event)||!p||typeof p!=='object')throw Error('Unsupported booking event');
 if(event==='BOOKING_NO_SHOW_UPDATED'){
  if(!known||uid(p.bookingUid)!==known.uid||!Array.isArray(p.attendees)||p.attendees.length!==1||normalEmail(p.attendees[0].email)!==known.email||typeof p.attendees[0].noShow!=='boolean')throw Error('Unknown no-show booking');
  const updated=date(root.createdAt);if(Date.parse(updated)>Date.now()+5*60000)throw Error('Future booking update');
  return {event,booking:{...known,status:p.attendees[0].noShow?'no_show':'booked',provider_updated_at:updated}};
 }
 if(Number(p.eventTypeId)!==CAL_EVENT_TYPE_ID||normalEmail(p.organizer?.email)!=='info@tekoto.com')throw Error('Unexpected booking owner or event type');
 if(!Array.isArray(p.attendees)||p.attendees.length!==1)throw Error('One-to-one appointments only');
 const attendee=p.attendees[0],email=normalEmail(attendee.email);if(!email)throw Error('Invalid attendee email');
 const name=String(attendee.name||'').replace(/[\x00-\x1f]/g,' ').trim().slice(0,100)||'Tekoto customer';
 const start=date(p.startTime),end=date(p.endTime),duration=Date.parse(end)-Date.parse(start);
 if(duration!==15*60000)throw Error('Unexpected appointment duration');
 const id=uid(p.uid||p.bookingUid),updated=date(root.createdAt);
 if(Date.parse(updated)>Date.now()+5*60000)throw Error('Future booking update');
 const status=event==='BOOKING_CANCELLED'||event==='BOOKING_REJECTED'?'cancelled':event==='BOOKING_NO_SHOW_UPDATED'&&attendee.noShow===true?'no_show':'booked';
 // Telephone location and attendee.phoneNumber are fields in Cal's signed payload.
 const phoneValue=String(attendee.phoneNumber||p.location||'').replace(/[\s().-]/g,''),phone=/^\+[1-9]\d{7,14}$/.test(phoneValue)?phoneValue:'';
 return {event,booking:{uid:id,email,name,phone,start_at:start,end_at:end,timezone:'Europe/London',status,previous_uid:event==='BOOKING_RESCHEDULED'&&p.rescheduleUid?uid(p.rescheduleUid):null,provider_updated_at:updated,manage_url:'https://cal.com/booking/'+encodeURIComponent(id)}};
}
export function reminderDue(start:number,hours:24|1,now=Date.now()){const due=start-hours*3600000;return due>now?due:null;}
export function marketingEligible(s:{confirmed:boolean;stopped:boolean;paid:boolean;callPending:boolean;manualHold:boolean}){return s.confirmed&&!s.stopped&&!s.paid&&!s.callPending&&!s.manualHold;}

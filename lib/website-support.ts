import {db} from './checkout';
import {request as recordRequest} from './website-support.cjs';
import {rateLimit,reply} from './brochure';
import {notifySupportOwner} from './support-notification';
import {safeFunnelSignal} from './email-funnel';
export async function websiteSupport(request:Request,data:Record<string,unknown>){
 let record;try{record=recordRequest(data)}catch(e){return reply({message:e instanceof Error?e.message:'Check your request.'},400)}
 const existing=await db().prepare('SELECT email FROM support_tickets WHERE id=?').bind(record.id).first<{email:string}>();
 if(existing){if(existing.email!==record.email)return reply({message:'Request reference already used.'},409);const job=await db().prepare('SELECT status FROM customer_mail_jobs WHERE id=?').bind('support-owner-'+record.id).first<{status:string}>();return reply({recorded:true,reference:record.reference,notificationStatus:job?.status==='sent'?'Sent':'Review required'});}
 if(!await rateLimit(request,'support',6))return reply({message:'Please wait before sending another request.'},429);
 const count=await db().prepare('SELECT COUNT(*) AS count FROM support_tickets WHERE email=? AND created_at>?').bind(record.email,new Date(Date.now()-3600000).toISOString()).first<{count:number}>();if((count?.count||0)>=3)return reply({message:'Please wait before sending another request.'},429);
 const message=[record.phone?'Phone: '+record.phone:'',record.time?'Best time: '+record.time:'',record.van?'Van: '+record.van:'',record.message].filter(Boolean).join('\n');
 const claim=await db().prepare("INSERT INTO support_tickets(id,name,email,queue_number,topic,message,created_at) VALUES(?,?,?,NULL,?,?,?) ON CONFLICT DO NOTHING").bind(record.id,record.name,record.email,data.kind==='call'?'Call request':'Website question',message,record.createdAt).run();
 let notified=false;if(claim.meta.changes){try{notified=await notifySupportOwner({id:record.id,name:record.name,email:record.email,queue_number:null,topic:data.kind==='call'?'Call request':'Website question',message,created_at:record.createdAt})}catch{console.error('Support owner notification needs review')}}
 if(claim.meta.changes)await safeFunnelSignal('support_received',record.id,record.email,record.name);
 return reply({recorded:true,reference:record.reference,notificationStatus:notified?'Sent':'Review required'});
}

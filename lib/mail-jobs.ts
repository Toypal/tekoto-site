import { db } from "./checkout";
import { sendDocumentMail } from "./document-mail";
// Customer layout: greeting, lead, single next step, details, sign-off; retained documents stay below the rule.
const rule='\n\n----------\n\n',signOff='Questions? Reply to this email, WhatsApp us on +44 7355 468973 (https://wa.me/447355468973) or book a 15-minute call: https://cal.com/tekoto-van-camper-consultation/15min?cal.tz=Europe/London\nSam, Tekoto\n\nHeartoid Ltd, company 14102802';
export type MailOptions={hi?:string;action?:[string,string];resend?:boolean};
export async function queueMail(id:string,queue:number,recipient:string,subject:string,body:string,o:MailOptions={}){
  if(o.hi!==undefined){const [message,...below]=body.split(rule),[lead,...rest]=message.split('\n\n'),first=o.hi.trim().split(/\s+/)[0];body=['Hi'+(first?' '+first:'')+',',lead,...(o.action?[o.action.join(': ')]:[]),...rest,signOff].join('\n\n')+(below.length?rule+below.join(rule):'');}
  await db().prepare("INSERT INTO customer_mail_jobs (id,queue_number,recipient,subject,body,status,attempts,updated_at) VALUES (?,?,?,?,?,'pending',0,?) ON CONFLICT DO NOTHING").bind(id,queue,recipient,subject,body,new Date().toISOString()).run();
  return deliverMail(id,o.resend);
}
// Automatic duplicates stay idempotent. Only an explicit owner resend reopens a sent job, with a fresh delivery key so the sender does not treat it as a duplicate.
export async function deliverMail(id:string,resend=false){
  const now=new Date().toISOString(),stale=new Date(Date.now()-120000).toISOString();
  const again=resend&&(await db().prepare("SELECT status FROM customer_mail_jobs WHERE id=?").bind(id).first<{status:string}>())?.status==='sent';
  const job=await db().prepare("UPDATE customer_mail_jobs SET status='sending',attempts=attempts+1,updated_at=? WHERE id=? AND (status IN ('pending','review_required') OR (status='sent' AND ?=1) OR (status='sending' AND updated_at<?)) RETURNING recipient,subject,body,attempts").bind(now,id,again?1:0,stale).first<{recipient:string;subject:string;body:string;attempts:number}>();
  if(!job){const existing=await db().prepare("SELECT status FROM customer_mail_jobs WHERE id=?").bind(id).first<{status:string}>();return existing?.status==='sent';}
  const replyTo=id.startsWith('support-owner-')?job.body.match(/^Email: ([^\s@]+@[^\s@]+\.[^\s@]+)$/m)?.[1]:undefined;
  const sent=await sendDocumentMail(job.recipient,job.subject,job.body,again?(id+'-r'+job.attempts).slice(-120):id,replyTo);
  await db().prepare("UPDATE customer_mail_jobs SET status=?,updated_at=? WHERE id=?").bind(sent||again?'sent':'review_required',new Date().toISOString(),id).run();
  return sent;
}

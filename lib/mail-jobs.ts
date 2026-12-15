import { db } from "./checkout";
import { sendDocumentMail } from "./document-mail";
export async function queueMail(id:string,queue:number,recipient:string,subject:string,body:string){
  await db().prepare("INSERT INTO customer_mail_jobs (id,queue_number,recipient,subject,body,status,attempts,updated_at) VALUES (?,?,?,?,?,'pending',0,?) ON CONFLICT DO NOTHING").bind(id,queue,recipient,subject,body,new Date().toISOString()).run();
  return deliverMail(id);
}
export async function deliverMail(id:string){
  const now=new Date().toISOString(),stale=new Date(Date.now()-120000).toISOString();
  const job=await db().prepare("UPDATE customer_mail_jobs SET status='sending',attempts=attempts+1,updated_at=? WHERE id=? AND (status IN ('pending','review_required') OR (status='sending' AND updated_at<?)) RETURNING recipient,subject,body").bind(now,id,stale).first<{recipient:string;subject:string;body:string}>();
  if(!job){const existing=await db().prepare("SELECT status FROM customer_mail_jobs WHERE id=?").bind(id).first<{status:string}>();return existing?.status==='sent';}
  const sent=await sendDocumentMail(job.recipient,job.subject,job.body,id);
  await db().prepare("UPDATE customer_mail_jobs SET status=?,updated_at=? WHERE id=?").bind(sent?'sent':'review_required',new Date().toISOString(),id).run();
  return sent;
}

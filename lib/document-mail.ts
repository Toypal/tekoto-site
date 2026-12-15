import { env } from "cloudflare:workers";

export async function mailReady(): Promise<boolean> {
  if(!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET) return false;
  try { const r=await fetch(env.TEKOTO_MAIL_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'capabilities',secret:env.TEKOTO_MAIL_WEBHOOK_SECRET}),signal:AbortSignal.timeout(10000)}); return r.ok&&(await r.text()).trim()==='tekoto-documents-v1'; } catch {return false;}
}
export async function sendDocumentMail(recipient:string,subject:string,body:string,deliveryKey:string):Promise<boolean>{
  if(!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET)return false;
  try {const r=await fetch(env.TEKOTO_MAIL_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'customer_document_email',secret:env.TEKOTO_MAIL_WEBHOOK_SECRET,recipient,subject,body,deliveryKey}),signal:AbortSignal.timeout(20000)}); return r.ok&&(await r.text()).trim()==='sent';}catch{return false;}
}

import { env } from "cloudflare:workers";

export async function mailReady(): Promise<boolean> {
  if(!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET) return false;
  try { const r=await fetch(env.TEKOTO_MAIL_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'capabilities',secret:env.TEKOTO_MAIL_WEBHOOK_SECRET}),signal:AbortSignal.timeout(10000)}); return r.ok&&(await r.text()).trim()==='tekoto-documents-v1'; } catch {return false;}
}
// Branded version of a current-flow customer email, derived from the retained plain text so both always say the same thing.
// Colours follow public/storefront/storefront.css. Other emails stay plain text.
export function mailHtml(body:string):string|undefined{
  const end=body.indexOf('\nSam, Tekoto');if(end<0)return;
  const esc=(t:string)=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),text=(t:string)=>esc(t).replace(/https:\/\/[^\s)]*[^\s).,;]/g,u=>'<a href="'+u+'" style="color:#11383b">'+u+'</a>').replace(/\n/g,'<br>');
  let button=false;const below=body.slice(end+12).replace(/^\s*Heartoid Ltd, company 14102802/,'').replace(/^[\s-]+/,''),message=(body.slice(0,end)+'\nSam, Tekoto').split('\n\n').map(p=>{
    const m=button?null:/^([^\n:]{3,60}): (https:\/\/tekoto\.com\/[^\s"<>]*)$/.exec(p);if(!m)return '<p style="margin:0 0 16px">'+text(p)+'</p>';
    button=true;return '<p style="margin:0 0 20px"><a href="'+esc(m[2])+'" style="display:inline-block;background:#dff581;border:1px solid #dff581;border-radius:7px;color:#0b393d;font-weight:600;padding:14px 22px;text-decoration:none">'+esc(m[1])+'</a></p>';
  }).join('');
  return '<!doctype html><html lang="en-GB"><body style="margin:0;background:#f6f8f7;color:#11383b;font-family:Arial,sans-serif;font-size:16px;line-height:1.5"><div style="max-width:600px;margin:0 auto;padding:24px 20px"><p style="margin:0 0 20px"><a href="https://tekoto.com/"><img src="https://tekoto.com/images/brand/Tekoto-combined-transparent.png" alt="Tekoto" width="180" height="60" style="display:block;border:0;width:180px;height:auto"></a></p><div style="background:#ffffff;border:1px solid #d9e3df;border-radius:7px;padding:24px 22px 8px">'+message+'</div>'+(below?'<div style="margin:20px 0 0;color:#53696a;font-size:13px;white-space:pre-wrap">'+text(below).replace(/<br>/g,'\n')+'</div>':'')+'<p style="margin:20px 0 0;border-top:1px solid #d9e3df;padding-top:14px;color:#53696a;font-size:13px">Heartoid Ltd, company 14102802</p></div></body></html>';
}
export async function sendDocumentMail(recipient:string,subject:string,body:string,deliveryKey:string,replyTo?:string):Promise<boolean>{
  if(!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET)return false;
  // The sender rejects requests over 100,000 characters, so the optional html is dropped before the retained text is put at risk.
  const base={event:'customer_document_email',secret:env.TEKOTO_MAIL_WEBHOOK_SECRET,recipient,subject,body,deliveryKey,...(replyTo?{replyTo}:{})},html=mailHtml(body),full=JSON.stringify({...base,html});
  try {const r=await fetch(env.TEKOTO_MAIL_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:html&&full.length<=95000?full:JSON.stringify(base),signal:AbortSignal.timeout(20000)}); return r.ok&&(await r.text()).trim()==='sent';}catch{return false;}
}

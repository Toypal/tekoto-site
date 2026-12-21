import { env } from "cloudflare:workers";

export async function mailReady(): Promise<boolean> {
  if(!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET) return false;
  try { const r=await fetch(env.TEKOTO_MAIL_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'capabilities',secret:env.TEKOTO_MAIL_WEBHOOK_SECRET}),signal:AbortSignal.timeout(10000)}); return r.ok&&(await r.text()).trim()==='tekoto-documents-v1'; } catch {return false;}
}
// Branded version of a current-flow customer email, derived from the retained plain text so both always say the same thing.
// Colours follow public/storefront/storefront.css. Other emails stay plain text.
export function mailHtml(body:string):string|undefined{
  const end=body.indexOf('\nSam, Tekoto');if(end<0)return;
  const esc=(t:string)=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),text=(t:string)=>esc(t).replace(/https:\/\/[^\s)]*[^\s).,;]/g,u=>'<a href="'+u+'" style="color:#103a3c;font-weight:bold">'+u+'</a>').replace(/\n/g,'<br>');
  let button=false;const below=body.slice(end+12).replace(/^\s*Heartoid Ltd, company 14102802/,'').replace(/^[\s-]+/,''),message=(body.slice(0,end)+'\nSam, Tekoto').split('\n\n').map(p=>{
    const m=button?null:/^([^\n:]{3,60}): (https:\/\/tekoto\.com\/[^\s"<>]*)$/.exec(p);if(!m)return '<p style="margin:0 0 16px">'+text(p)+'</p>';
    button=true;return '<p style="margin:0 0 20px"><a href="'+esc(m[2])+'" style="display:inline-block;background:#dff581;border-radius:8px;padding:16px 22px;color:#103a3c;font-size:17px;font-weight:bold;text-decoration:none">'+esc(m[1])+'</a></p>';
  }).join('');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/></head><body style="margin:0;background:#f6f8f7;color:#103a3c;font-family:Arial,Helvetica,sans-serif"><table cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr><td align="center" style="padding:24px 12px"><table cellpadding="0" cellspacing="0" role="presentation" style="width:100%;max-width:600px;background:#fff;border-radius:12px" width="600"><tr><td align="center" style="padding:28px 24px 8px"><a href="https://tekoto.com/"><img alt="Tekoto" src="https://tekoto.com/images/brand/Tekoto-combined-transparent.png" style="width:240px;max-width:100%;height:auto;border:0" width="240"/></a></td></tr><tr><td style="padding:20px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#103a3c">'+message+'</td></tr>'+(below?'<tr><td style="padding:16px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#53696a;border-top:1px solid #d4e0dc;white-space:pre-wrap">'+text(below).replace(/<br>/g,'\n')+'</td></tr>':'')+'<tr><td style="padding:16px 28px 24px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#53696a;border-top:1px solid #d4e0dc">Tekoto is a trading name of Heartoid Ltd, company 14102802 &middot; <a href="mailto:info@tekoto.com" style="color:#103a3c">info@tekoto.com</a></td></tr></table></td></tr></table></body></html>';
}
export async function sendDocumentMail(recipient:string,subject:string,body:string,deliveryKey:string,replyTo?:string):Promise<boolean>{
  if(!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET)return false;
  // The sender rejects requests over 100,000 characters, so the optional html is dropped before the retained text is put at risk.
  const base={event:'customer_document_email',secret:env.TEKOTO_MAIL_WEBHOOK_SECRET,recipient,subject,body,deliveryKey,...(replyTo?{replyTo}:{})},html=mailHtml(body),full=JSON.stringify({...base,html});
  try {const r=await fetch(env.TEKOTO_MAIL_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:html&&full.length<=95000?full:JSON.stringify(base),signal:AbortSignal.timeout(20000)}); return r.ok&&(await r.text()).trim()==='sent';}catch{return false;}
}

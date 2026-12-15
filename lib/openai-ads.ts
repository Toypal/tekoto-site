import {env,waitUntil} from "cloudflare:workers";
import config from "../public/tracking-config.json";

// Never use a payment/session token or a customer identifier as the shared event ID.
export function openaiCheckoutContext(request:Request, choice:Record<string,unknown>, ownerTest:boolean){
  if(ownerTest || choice.openaiAdsConsent!==true || choice.marketingConsent!==true ||
     !config.allowedHosts.includes(new URL(request.url).hostname))return {};
  const cookie=(name:string)=>request.headers.get("cookie")?.split(/;\s*/).find(v=>v.startsWith(name+"="))?.slice(name.length+1);
  const short=(v:string|undefined)=>v && v.length<=1024 ? v : undefined;
  return {openaiOrderId:"reservation-"+crypto.randomUUID(),openaiOppref:short(cookie("__oppref")),openaiObref:short(cookie("__obref"))};
}

// Live, verified reservations only. Provider callbacks and browser returns can race:
// the saved measurement ID is identical for either path (and for the Pixel).
export function scheduleOpenaiPurchase(selectionJSON:string,email:string,paidAt:string){
  try {
    if(!env.OPENAI_ADS_CONVERSIONS_API_KEY)return;
    const s=JSON.parse(selectionJSON);
    const at=Date.parse(paidAt);
    if(!s || s.marketingConsent!==true || typeof s.openaiOrderId!=='string' ||
       !/^reservation-[a-f0-9-]{36}$/.test(s.openaiOrderId) || !Number.isFinite(at) ||
       at>Date.now()+60000 || Date.now()-at>7*86400000)return;
    const run=async()=>{
      try {
        const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(email.trim().toLowerCase()));
        const result=await fetch("https://bzr.openai.com/v1/events?pid="+encodeURIComponent(config.openaiAdsPixelId),{
          method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.OPENAI_ADS_CONVERSIONS_API_KEY},
          signal:AbortSignal.timeout(3000),body:JSON.stringify({events:[{
            id:s.openaiOrderId,type:"order_created",timestamp_ms:at,action_source:"web",source_url:"https://tekoto.com/checkout-result",
            oppref:s.openaiOppref,user:{email_sha256:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join(""),user_agent:s.userAgent||undefined,obref:s.openaiObref},
            data:{type:"contents",amount:9900,currency:"GBP"}
          }]})});
        if(!result.ok)console.warn("OpenAI Ads reservation reporting unavailable",result.status);
      }catch{console.warn("OpenAI Ads reservation reporting unavailable");}
    };
    waitUntil(run());
  } catch { /* Measurement must never affect a payment or its confirmation. */ }
}

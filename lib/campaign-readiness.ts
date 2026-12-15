import {env} from 'cloudflare:workers';
import {db} from './checkout';
import {brochureContacts} from './admin-brochure';
import brochure from './brochure-document.json';
export async function campaignReadiness(){
 const database=db(),[earlier,website,meta,tally,staging,outbox]=await Promise.all([
 database.prepare('SELECT * FROM catalogue_requests').all<any>(),database.prepare('SELECT * FROM website_brochure_leads').all<any>(),database.prepare('SELECT * FROM meta_form_leads').all<any>(),database.prepare('SELECT * FROM tally_form_leads').all<any>(),database.prepare('SELECT id,provider_id FROM funnel_staging').all<{id:string;provider_id:string}>(),database.prepare('SELECT status,COUNT(*) n FROM funnel_outbox GROUP BY status').all<{status:string;n:number}>()
 ]);
 const contacts=brochureContacts(earlier.results,website.results,meta.results,[],tally.results);
 const providers:Record<string,unknown>={};
 if(env.TEKOTO_KLAVIYO_API_KEY){for(const [name,route] of [['flows','flows'],['metrics','metrics'],['lists','lists']] as const){try{const r=await fetch('https://a.klaviyo.com/api/'+route,{headers:{Authorization:'Klaviyo-API-Key '+env.TEKOTO_KLAVIYO_API_KEY,revision:'2026-10-15',Accept:'application/vnd.api+json'},signal:AbortSignal.timeout(10000)});const body=await r.json() as any;providers[name]={status:r.status,items:r.ok?body.data?.map((x:any)=>({id:x.id,name:x.attributes?.name,status:x.attributes?.status})):undefined,error:r.ok?undefined:body.errors?.[0]?.detail};}catch{providers[name]={error:'Connection could not be verified'}}}}
 const flowId=staging.results.find(r=>r.id==='flow:nurture')?.provider_id;
 if(env.TEKOTO_KLAVIYO_API_KEY&&flowId&&/^[A-Za-z0-9]+$/.test(flowId)){
  try{
   const response=await fetch('https://a.klaviyo.com/api/flows/'+flowId+'?additional-fields[flow]=definition',{headers:{Authorization:'Klaviyo-API-Key '+env.TEKOTO_KLAVIYO_API_KEY,revision:'2026-10-15',Accept:'application/vnd.api+json'},signal:AbortSignal.timeout(10000)});
   const body=await response.json() as any,attributes=body.data?.attributes,definition=attributes?.definition;
   if(!response.ok)providers.nurtureDefinition={status:response.status,error:body.errors?.[0]?.detail};
   else{
    const actions=definition?.actions||[],byId=new Map<string,any>(actions.map((action:any)=>[String(action.id||action.temporary_id),action])),seen=new Set<string>(),sequence=[];
    let next=String(definition?.entry_action_id||''),day=0;
    while(next&&byId.has(next)&&!seen.has(next)){
     seen.add(next);const action=byId.get(next);
     if(action.type==='time-delay')day+=Number(action.data?.value||0)*(action.data?.unit==='hours'?1/24:1);
     if(action.type==='send-email')sequence.push({name:action.data?.message?.name,day,status:action.data?.status,subject:action.data?.message?.subject_line,additionalFilters:action.data?.message?.additional_filters||null});
     next=String(action.links?.next||'');
    }
    providers.nurtureDefinition={status:response.status,flowStatus:attributes.status,triggers:definition?.triggers,profileFilter:definition?.profile_filter,reentry:definition?.reentry_criteria,sequence,allActionsReachable:seen.size===actions.length,hasCycle:!!next&&seen.has(next)};
   }
  }catch{providers.nurtureDefinition={error:'Saved flow structure could not be verified'}}
 }
 return {paused:env.TEKOTO_FUNNEL_MODE==='paused',brochure,counts:{meta:meta.results.length,website:website.results.length,earlierWebsite:earlier.results.length,tally:tally.results.length,uniqueMailboxContacts:contacts.length,multipleSources:contacts.filter(c=>c.channels.filter(x=>x!=='appointment').length>1).length,sharedPhoneReview:contacts.filter(c=>c.duplicateReview).length,confirmedWebsitePermission:contacts.filter(c=>c.permissionState==='confirmed').length,unsubscribed:contacts.filter(c=>c.permissionState==='stopped').length},savedTemplates:staging.results.filter(r=>r.id.startsWith('template:')).length,storedFlows:staging.results.filter(r=>r.id.startsWith('flow:')).map(r=>({id:r.id,providerId:r.provider_id})),providers,outbox:outbox.results,calWebhookSecretConfigured:!!env.TEKOTO_CAL_WEBHOOK_SECRET};
}

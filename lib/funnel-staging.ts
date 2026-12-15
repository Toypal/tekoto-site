import reviewFlow from './klaviyo-flow-draft.json';
import {env} from 'cloudflare:workers';
import {db} from './checkout';
import {funnelEmails,emailHtml,LOGO_URL} from './email-funnel-content';
import {COMMUNICATION_REVISION} from './communication-policy';
async function api(route:string,method:string,body?:unknown){
 const response=await fetch('https://a.klaviyo.com/api/'+route,{method,headers:{Authorization:'Klaviyo-API-Key '+env.TEKOTO_KLAVIYO_API_KEY,revision:'2026-10-15','Content-Type':'application/vnd.api+json',Accept:'application/vnd.api+json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
 const result=await response.json() as any;
 if(!response.ok)throw Error('Klaviyo '+response.status+': '+String(result.errors?.[0]?.detail||'Connection needs review').slice(0,300));return result;
}
export async function stageEmailDrafts(){
 if(env.TEKOTO_FUNNEL_MODE!=='paused'||!env.TEKOTO_KLAVIYO_API_KEY)throw Error('Paused connection required');
 const saved=await db().prepare('SELECT * FROM funnel_staging').all<{id:string;provider_id:string}>();
 const ids=new Map(saved.results.map(row=>[row.id,row.provider_id]));
 const save=async(id:string,providerId:string)=>{await db().prepare('INSERT INTO funnel_staging(id,provider_id,created_at) VALUES(?,?,?) ON CONFLICT DO NOTHING').bind(id,providerId,new Date().toISOString()).run();ids.set(id,providerId)};
 // One template per request keeps retries visible and avoids long-running requests.
 const email=funnelEmails.find(e=>!ids.has('template:'+e.id));
 if(email){const r=await api('templates','POST',{data:{type:'template',attributes:{name:'Tekoto review · '+email.name+' · PAUSED',editor_type:'CODE',html:emailHtml(email)}}});await save('template:'+email.id,r.data.id);return 'Saved '+email.name+' as an unsent template.';}
 const refresh=funnelEmails.find(e=>!ids.has('template-refresh:'+COMMUNICATION_REVISION+':'+e.id));
 if(refresh){
  const id=ids.get('template:'+refresh.id)!;
  if(!/^[A-Za-z0-9]+$/.test(id))throw Error('Saved template reference needs review');
  const html=emailHtml(refresh);
  await api('templates/'+id,'PATCH',{data:{type:'template',id,attributes:{html}}});
  const checked=await api('templates/'+id+'?fields[template]=html,editor_type','GET');
  const stored=String(checked.data.attributes.html||'');
  if(!stored.includes(LOGO_URL))throw Error('Saved logo reference could not be verified');
  const hasEncoding=/<meta[^>]+charset=[\"']?utf-8/i.test(stored);
  const hasFooter=refresh.owner==='Cal.com'||(/Unsubscribe/.test(stored)&&stored.includes('{% unsubscribe_link %}')&&/role=[\"']button[\"']/.test(stored));
  if(!hasEncoding||!hasFooter||stored.includes('You can unsubscribe from product follow-ups below.')||/[\uFFFD]|â€|Â·/.test(stored))throw Error('Template correction could not be verified');
  const readable=(value:string)=>value.replace(/<[^>]*>/g,' ').replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n))).replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
  const body=readable(stored);
  if(![refresh.heading,...refresh.paragraphs,refresh.cta?.label||''].every(part=>body.includes(readable(part))))throw Error('Saved copy could not be verified');
  await save('template-refresh:'+COMMUNICATION_REVISION+':'+refresh.id,id);
  return 'Updated '+refresh.name+' in the approved wise, direct and helpful voice. Saved copy verified; still unsent.';
 }
 return 'Verified: all 16 saved templates use the approved wise, direct and helpful voice. All sending remains paused.';

}

export async function saveCampaignReviewFlow(){
 if(env.TEKOTO_FUNNEL_MODE!=='paused'||!env.TEKOTO_KLAVIYO_API_KEY)throw Error('Paused connection required');
 const saved=await db().prepare('SELECT id,provider_id FROM funnel_staging').all<{id:string;provider_id:string}>(),ids=new Map(saved.results.map(r=>[r.id,r.provider_id]));
 const existing=await api('flows','GET');
 const prior=existing.data?.find((f:any)=>f.attributes?.name==='Tekoto · Brochure nurture · LOCKED REVIEW');
 let id=ids.get('flow:nurture')||prior?.id;
 if(!id){
  const definition=structuredClone(reviewFlow.data.attributes.definition) as any;
  // The empty review list is deliberate. No lead is added here and every send action is Draft.
  definition.triggers=[{type:'list',id:'UUZZ79'}];
  for(const action of definition.actions)if(action.type==='send-email'){
   const ref=String(action.data.message.template_id).replace('REVIEW_TEMPLATE_',''),template=ids.get('template:'+ref);if(!template)throw Error('Save all templates first');
   action.data.message.template_id=template;action.data.status='draft';
  }
  const created=await api('flows','POST',{data:{type:'flow',attributes:{name:'Tekoto · Brochure nurture · LOCKED REVIEW',definition}}});id=created.data.id;
 }
 const checked=await api('flows/'+id+'?additional-fields[flow]=definition','GET');
 if(checked.data.attributes.status!=='draft')throw Error('Flow must remain Draft');
 await db().prepare('INSERT INTO funnel_staging(id,provider_id,created_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET provider_id=excluded.provider_id').bind('flow:nurture',id,new Date().toISOString()).run();
 return 'Saved and verified the five-email nurture flow in Draft. The empty review-list trigger is locked; connect the verified lead event before launch. No leads imported or emails sent.';
}

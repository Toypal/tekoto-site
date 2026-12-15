import {reconcileWebsiteFollowups} from './mailing-reconcile';
import {env} from 'cloudflare:workers';
import {validateMetaExport,importMetaLeads} from './meta-leads';
import {audienceReview,stageAudienceBatch,openingDeliveryStatus} from './launch-review';
import {dispatchFunnel} from './email-funnel';

const sources:Record<string,{tab:string;form:string}>={
 '1EsbD27nhZFS4xtSUNHOQOy_zGsdyxF6PvMTqMmr-_WY':{tab:'TEKOTO LEAD-copy',form:'884865751264371'},
 '1UcZ1KX9nnN584XttB4_nfzgZDbSqtIYacF2Arctwv9I':{tab:'Sheet1',form:'1693720402086193'}
};
export const launchTools=[
 {name:'tekoto_prepare_brochure_audience',description:'Update one bounded batch of named, deduplicated Meta, Tally and website mailing contacts. The owner confirmed imported enquiry mailing permission on 8 December 2026. New eligible list members receive their opening brochure through the Live flow. Actual brochure receipts then enrol mailboxes once in the five-email follow-up sequence. Repeat while the top-level remaining count is positive. Preserve unsubscribes and customer/payment holds. Never unsuppress, repeat a brochure or back-populate a flow.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'tekoto_launch_status',description:'Read aggregate lead counts and sending pause status. Returns no contact details or credentials.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'tekoto_sync_meta_sheet',description:'Import rows read from one of the two approved private Meta-connected Google Sheets. Deduplicates source lead IDs. Does not subscribe, enrol or email contacts.',inputSchema:{type:'object',properties:{spreadsheet_id:{type:'string',enum:Object.keys(sources)},sheet_name:{type:'string'},rows:{type:'array',minItems:2,maxItems:1001,items:{type:'array',maxItems:26,items:{type:'string'}}}},required:['spreadsheet_id','sheet_name','rows'],additionalProperties:false}},
 {name:'tekoto_retry_funnel_events',description:'Retry at most three pending integration events. Always does nothing while the funnel is paused. Does not activate a campaign, subscribe a contact or send a campaign email.',inputSchema:{type:'object',properties:{},additionalProperties:false}}
];
export function launchToolOwner(headers:Headers){
 // These headers are authenticated and supplied by Sites, never browser form inputs.
 const id=headers.get('oai-authenticated-user-id'),email=headers.get('oai-authenticated-user-email')?.toLowerCase();
 return !!id&&(id===env.TEKOTO_OWNER_USER_ID||email==='heartoidapp@gmail.com');
}
export async function callLaunchTool(name:string,input:any,actor:string){
 if(name==='tekoto_prepare_brochure_audience'){const result=await stageAudienceBatch(),mailingFollowups=env.TEKOTO_FUNNEL_MODE==='live'?await reconcileWebsiteFollowups():null,profilesRemaining=Number(result.match(/(\d+) remain\./)?.[1]||0);return {result,mailingFollowups,remaining:profilesRemaining+(mailingFollowups?.remaining||0)};}
 if(name==='tekoto_launch_status'){
  const r=await audienceReview();return {delivery:await openingDeliveryStatus(),paused:r.paused,sourceRecords:r.sourceRecords,uniqueContacts:r.uniqueContacts,candidates:r.candidates.length,held:r.held.length,confirmedMarketingCandidates:r.candidates.filter(c=>c.marketingConfirmed).length};
 }
 if(name==='tekoto_retry_funnel_events')return dispatchFunnel();
 if(name!=='tekoto_sync_meta_sheet')throw Error('Unsupported tool');
 const source=sources[input?.spreadsheet_id];if(!source||input.sheet_name!==source.tab)throw Error('Use the approved source spreadsheet and tab');
 if(!Array.isArray(input.rows)||input.rows.length<2||input.rows.length>1001||input.rows.some((r:any)=>!Array.isArray(r)||r.length>26||r.some((v:any)=>typeof v!=='string'||v.length>2000)))throw Error('Invalid bounded sheet rows');
 const rows=input.rows as string[][],headers=rows[0],emailColumn=headers.indexOf('email');if(emailColumn<0)throw Error('Meta email header missing');
 const real=[headers,...rows.slice(1).filter(r=>r.some(v=>v.trim())&&!/^(test@meta\.com)$/i.test(r[emailColumn]||''))];
 if(real.length===1)return {added:0,alreadyPresent:0,excludedTests:rows.length-1,sendingPaused:env.TEKOTO_FUNNEL_MODE==='paused'};
 const csv=real.map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',')).join('\n'),leads=validateMetaExport(csv);
 if(leads.some(l=>l.form_id!==source.form))throw Error('The sheet includes an unexpected Meta form');
 const result=await importMetaLeads(leads,actor,'Connected Google Sheet · '+source.tab);
 return {...result,excludedTests:rows.length-real.length,sendingPaused:env.TEKOTO_FUNNEL_MODE==='paused',subscriptionsChanged:false,emailsSent:0};
}

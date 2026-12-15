import {db} from './checkout';
export type MetaLead={lead_id:string;form_id:string;form_name:string;created_at:string;name:string;email:string;phone:string;van:string;timing:string;platform:string;campaign_id:string;campaign_name:string;ad_id:string;ad_name:string};
// Native Meta exports use quoted CSV (or UTF-16 tab-separated files).
export function parseDelimited(text:string):string[][]{
 text=text.replace(/^\uFEFF/,'');const separator=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else if(quoted)quoted=false;else if(!cell)quoted=true;else throw Error('Invalid quotation in the export.');}else if(!quoted&&ch===separator){row.push(cell);cell=''}else if(!quoted&&(ch==='\n'||ch==='\r')){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell=''}else cell+=ch;}
 if(quoted)throw Error('The export has an unfinished quoted field.');row.push(cell);if(row.some(v=>v.trim()))rows.push(row);return rows;
}
export function validateMetaExport(text:string):MetaLead[]{
 const rows=parseDelimited(text);if(rows.length<2)throw Error('No Meta leads found in this file.');if(rows.length>1001)throw Error('Import up to 1,000 submissions at a time.');
 const headers=rows[0].map(h=>h.trim().toLowerCase()),required=['id','created_time','form_id','form_name'];for(const h of required)if(!headers.includes(h))throw Error('Use a Meta Instant Form CSV export, including '+h+'.');
 const clean=(value:string,max=500)=>String(value||'').trim().replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').slice(0,max);
 const seen=new Set<string>(),leads:MetaLead[]=[];
 for(let i=1;i<rows.length;i++){
  const get=(h:string)=>clean(rows[i][headers.indexOf(h)]||''),id=get('id').replace(/^l:/,''),form=get('form_id').replace(/^f:/,''),date=Date.parse(get('created_time')),email=get('email').toLowerCase();
  if(!/^\d{5,30}$/.test(id)||!/^\d{5,30}$/.test(form)||!get('form_name')||!Number.isFinite(date)||date>Date.now()+86400000)throw Error('Check the Meta lead ID, form and date on row '+(i+1)+'.');
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Check the email address on row '+(i+1)+'.');
  if(seen.has(id))continue;seen.add(id);
  const platform=get('platform');if(platform&&!['fb','ig','facebook','instagram'].includes(platform.toLowerCase()))throw Error('Unknown Meta platform on row '+(i+1)+'.');
  leads.push({lead_id:id,form_id:form,form_name:get('form_name'),created_at:new Date(date).toISOString(),name:get('full_name')||[get('first_name'),get('last_name')].filter(Boolean).join(' '),email,phone:get('phone_number').replace(/^p:/,''),van:get('van_model?'),timing:get('when_are_you_looking_to_start_your_build?'),platform,campaign_id:get('campaign_id').replace(/^c:/,''),campaign_name:get('campaign_name'),ad_id:get('ad_id').replace(/^ag:/,''),ad_name:get('ad_name')});
 }
 return leads;
}
export async function importMetaLeads(leads:MetaLead[],actor:string,filename:string){
 const id=crypto.randomUUID(),at=new Date().toISOString();
 // Both the records and the import receipt commit together. Re-importing a lead ID does nothing.
 const insert=db().prepare(`INSERT INTO meta_form_leads(lead_id,form_id,form_name,created_at,name,email,phone,van,timing,platform,campaign_id,campaign_name,ad_id,ad_name,import_id)
 SELECT json_extract(value,'$.lead_id'),json_extract(value,'$.form_id'),json_extract(value,'$.form_name'),json_extract(value,'$.created_at'),json_extract(value,'$.name'),json_extract(value,'$.email'),json_extract(value,'$.phone'),json_extract(value,'$.van'),json_extract(value,'$.timing'),json_extract(value,'$.platform'),json_extract(value,'$.campaign_id'),json_extract(value,'$.campaign_name'),json_extract(value,'$.ad_id'),json_extract(value,'$.ad_name'),? FROM json_each(?) WHERE true ON CONFLICT(lead_id) DO NOTHING`).bind(id,JSON.stringify(leads));
 const receipt=db().prepare(`INSERT INTO meta_lead_imports(id,filename,actor,imported_at,submitted_count,new_count) VALUES(?,?,?,?,?,(SELECT COUNT(*) FROM meta_form_leads WHERE import_id=?))`).bind(id,filename.replace(/[\r\n\x00-\x1f]/g,'').slice(0,150),actor,at,leads.length,id);
 await db().batch([insert,receipt]);const result=await db().prepare('SELECT new_count FROM meta_lead_imports WHERE id=?').bind(id).first<{new_count:number}>();return{added:result?.new_count||0,alreadyPresent:leads.length-(result?.new_count||0)};
}

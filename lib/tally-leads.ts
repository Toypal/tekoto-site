import {db} from './checkout';
import {parseDelimited} from './meta-leads';
import {normalEmail} from './funnel-core';
import {contactPhone} from './contact-phone';
export const TALLY_FORM_ID='LZXARz';
export const TALLY_FORM_NOTICE='Information submitted will be used to send project details and updates.';
export type TallyLead={submission_id:string;respondent_id:string;form_id:string;created_at:string;name:string;email:string;phone:string;location:string;van:string;timing:string;interests:string;notes:string;details_json:string};
export function validateTallyExport(text:string):TallyLead[]{
 const rows=parseDelimited(text);if(rows.length<2||rows.length>1001)throw Error('Choose a Tally export with 1 to 1,000 submissions.');
 const headers=rows[0].map(x=>x.trim());for(const field of ['Submission ID','Respondent ID','Submitted at','Full Name:','Email:','Phone number:'])if(!headers.includes(field))throw Error('Tally export is missing '+field+'.');
 const clean=(s:string,max=1000)=>String(s||'').trim().replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').slice(0,max),seen=new Set<string>(),leads:TallyLead[]=[];
 for(let i=1;i<rows.length;i++){
  const get=(h:string)=>clean(rows[i][headers.indexOf(h)]||''),id=get('Submission ID'),respondent=get('Respondent ID'),email=normalEmail(get('Email:')),rawDate=get('Submitted at'),date=Date.parse(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(rawDate)?rawDate.replace(' ','T')+'Z':rawDate);
  if(!/^[A-Za-z0-9_-]{3,100}$/.test(id)||!respondent||!email||!Number.isFinite(date)||date>Date.now()+86400000)throw Error('Check the Tally email, submission ID and date on row '+(i+1)+'.');
  if(seen.has(id))continue;seen.add(id);
  const details=Object.fromEntries(headers.map((h,n)=>[h,clean(rows[i][n]||'',5000)]));
  leads.push({submission_id:id,respondent_id:respondent,form_id:TALLY_FORM_ID,created_at:new Date(date).toISOString(),name:get('Full Name:').slice(0,150),email,phone:contactPhone(get('Phone number:')),location:get('Where are you located?'),van:[get('What van do you have?'),get('Untitled short answer field')].filter(Boolean).join(' · '),timing:get('When are you planning your conversion?'),interests:get('Are you interested in:'),notes:get('Add any comment or questions:'),details_json:JSON.stringify(details)});
 }
 return leads;
}
export async function importTallyLeads(leads:TallyLead[],actor:string,filename:string){
 const id=crypto.randomUUID(),at=new Date().toISOString(),database=db();
 const insert=database.prepare(`INSERT INTO tally_form_leads(submission_id,respondent_id,form_id,created_at,name,email,phone,location,van,timing,interests,notes,details_json,notice,permission_state,import_id)
 SELECT json_extract(value,'$.submission_id'),json_extract(value,'$.respondent_id'),json_extract(value,'$.form_id'),json_extract(value,'$.created_at'),json_extract(value,'$.name'),json_extract(value,'$.email'),json_extract(value,'$.phone'),json_extract(value,'$.location'),json_extract(value,'$.van'),json_extract(value,'$.timing'),json_extract(value,'$.interests'),json_extract(value,'$.notes'),json_extract(value,'$.details_json'),?,'review_required',? FROM json_each(?) WHERE true ON CONFLICT(submission_id) DO NOTHING`).bind(TALLY_FORM_NOTICE,id,JSON.stringify(leads));
 const receipt=database.prepare('INSERT INTO tally_lead_imports(id,filename,actor,imported_at,submitted_count,new_count) VALUES(?,?,?,?,?,(SELECT COUNT(*) FROM tally_form_leads WHERE import_id=?))').bind(id,filename.replace(/[\r\n\x00-\x1f]/g,'').slice(0,150),actor,at,leads.length,id);
 await database.batch([insert,receipt]);const r=await database.prepare('SELECT new_count FROM tally_lead_imports WHERE id=?').bind(id).first<{new_count:number}>();return{added:r?.new_count||0,alreadyPresent:leads.length-(r?.new_count||0)};
}

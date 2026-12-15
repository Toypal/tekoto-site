import {findLead} from '../../../lib/brochure';
export const dynamic='force-dynamic';
export const metadata={title:'Tekoto email preferences',referrer:'same-origin',robots:{index:false,follow:false}};
export default async function Unsubscribe({searchParams}:{searchParams:Promise<{t?:string}>}){
 const p=await searchParams,raw=p.t||'',lead=await findLead(raw,'unsubscribe');
 return <main style={{maxWidth:680,margin:'50px auto',padding:28,color:'#11383b',fontFamily:'Arial,sans-serif'}}><a href="/">Tekoto</a><h1>{lead?.stopped_at?'You’re unsubscribed.':'Email preferences'}</h1><p>{!lead?'This link is invalid. Email info@tekoto.com for help.':lead.stopped_at?'Tekoto product follow-up emails are stopped. Essential messages about an existing order are unaffected.':'Confirm below to stop Tekoto product follow-up emails.'}</p>{lead&&!lead.stopped_at&&<form method="post" action="/api/brochure/unsubscribe"><input type="hidden" name="token" value={raw}/><button>Unsubscribe</button></form>}</main>;
}

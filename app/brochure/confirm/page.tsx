import ConfirmationForm from './confirmation-form';
import {findLead} from '../../../lib/brochure';
export const dynamic='force-dynamic';
export const metadata={title:'Your Tekoto brochure',referrer:'same-origin',robots:{index:false,follow:false}};
export default async function Confirm({searchParams}:{searchParams:Promise<{t?:string;sent?:string;retry?:string}>}){
 const p=await searchParams,raw=p.t||'',lead=await findLead(raw),valid=lead&&!lead.stopped_at&&(lead.verified_at||lead.expires_at>Date.now()),sent=valid&&lead.brochure_sent_at;
 return <main style={{maxWidth:680,margin:'50px auto',padding:28,color:'#11383b',fontFamily:'Arial,sans-serif'}}><a href="/">Tekoto</a>{valid?<ConfirmationForm token={raw} verified={!!lead.verified_at} sent={!!sent} retry={!!p.retry}/>:<><h1>Request a new confirmation.</h1><p>This link has expired, was replaced or is invalid. Request the brochure again on the Tekoto website.</p></>}<p><a href="/#van">Check my van</a> · <a href="/">Tekoto home</a></p></main>;
}

import {findLead} from '../../../../lib/brochure';
import {brochureResponse} from '../../../../lib/brochure-document';
export async function GET(request:Request){
 const lead=await findLead(new URL(request.url).searchParams.get('t')||'');
 if(!lead?.verified_at)return new Response('Confirm your email using the link we sent to receive the brochure.',{status:403,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 return brochureResponse();
}

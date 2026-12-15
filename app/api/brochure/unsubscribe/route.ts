import {brochureFormOrigin} from '../../../../lib/brochure';
import {db} from '../../../../lib/checkout';
import {findLead} from '../../../../lib/brochure';
import {safeFunnelSignal} from '../../../../lib/email-funnel';
export async function POST(request:Request){
 if(!brochureFormOrigin(request))return new Response('Use the unsubscribe page.',{status:403});
 const form=await request.formData(),raw=String(form.get('token')||''),lead=await findLead(raw,'unsubscribe');
 if(!lead)return new Response('This link is invalid. Email info@tekoto.com for help.',{status:400});
 await db().prepare('UPDATE website_brochure_leads SET stopped_at=COALESCE(stopped_at,?) WHERE id=?').bind(Date.now(),lead.id).run();
 await safeFunnelSignal('unsubscribed',lead.id,lead.email);
 return Response.redirect(new URL('/brochure/unsubscribe?t='+encodeURIComponent(raw),request.url),303);
}

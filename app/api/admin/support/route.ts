import {owner,csrfOkay} from '../../../../lib/admin';
import {db} from '../../../../lib/checkout';
import {notifySupportOwner,type SupportTicket} from '../../../../lib/support-notification';
export async function POST(request:Request){
 if(!await owner())return new Response('Owner sign-in required',{status:403});if(!csrfOkay(request))return new Response('Invalid request origin',{status:403});
 const form=await request.formData(),id=String(form.get('id')||'');if(!/^[a-f0-9-]{36}$/i.test(id))return new Response('Invalid request reference',{status:400});
 const ticket=await db().prepare('SELECT * FROM support_tickets WHERE id=?').bind(id).first<SupportTicket>();if(!ticket)return new Response('Support request not found',{status:404});
 let sent=false;try{sent=await notifySupportOwner(ticket)}catch{console.error('Support notification retry needs review')}
 return Response.redirect(new URL('/admin/support?notification='+(sent?'sent':'review_required'),request.url),303);
}

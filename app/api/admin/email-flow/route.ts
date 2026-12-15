import {owner,csrfOkay} from '../../../../lib/admin';
import {saveCallOutcome,holdSalesEmails} from '../../../../lib/email-funnel';
export async function POST(request:Request){
 if(!await owner())return new Response('Administrator sign-in required',{status:401});
 if(!csrfOkay(request))return new Response('Request not allowed',{status:403});
 const form=await request.formData();
 try{if(form.get('action')==='hold')await holdSalesEmails(String(form.get('email')||''),String(form.get('reason')||'Customer reply needs review'));
 else await saveCallOutcome(String(form.get('uid')||''),String(form.get('outcome')||''),String(form.get('notes')||''));}
 catch{return new Response('Call outcome could not be saved',{status:400})}
 return Response.redirect(new URL('/admin/email-flow',request.url),303);
}

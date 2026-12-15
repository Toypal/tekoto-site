import {exchangeAccessLink} from '../../../../lib/customer-access';
import {customerCookie} from '../../../../lib/customer-auth';
import {brochureFormOrigin} from '../../../../lib/brochure';
export async function POST(request:Request){
 if(!brochureFormOrigin(request))return new Response('Invalid request origin',{status:403});
 const form=await request.formData(),session=await exchangeAccessLink(String(form.get('token')||''));
 if(!session)return Response.redirect(new URL('/my-tekoto?invalid=1',request.url),303);
 return new Response(null,{status:303,headers:{Location:new URL('/my-tekoto/order?queue='+session.queue,request.url).toString(),'Set-Cookie':customerCookie(session.token),'Cache-Control':'private, no-store'}});
}

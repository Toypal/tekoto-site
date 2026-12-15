import {brochureFormOrigin as requestIsSameOrigin} from '../../../../../lib/brochure';
import {sendAdminCode,adminChallengeCookie,safeAdminReturn} from '../../../../../lib/admin-auth';
import {rateLimit} from '../../../../../lib/brochure';
export async function POST(request:Request){
 if(!requestIsSameOrigin(request))return new Response('Invalid request origin',{status:403});const form=await request.formData(),target=safeAdminReturn(form.get('return_to')),url=new URL('/admin/login',request.url);url.searchParams.set('return_to',target);
 if(!await rateLimit(request,'admin-login',10)){url.searchParams.set('error','limit');return request.headers.get('accept')?.includes('application/json')?Response.json({redirect:url.pathname+url.search}):Response.redirect(url,303)}
 let result={id:'',sent:false};try{result=await sendAdminCode()}catch{console.error('Admin sign-in email unavailable')}
 url.searchParams.set(result.sent?'sent':'error',result.sent?'1':'mail');const json=request.headers.get('accept')?.includes('application/json'),body=json?JSON.stringify({redirect:url.pathname+url.search}):null;return new Response(body,{status:json?200:303,headers:{...(json?{'Content-Type':'application/json'}:{Location:url.toString()}),'Cache-Control':'private, no-store',...(result.id?{'Set-Cookie':adminChallengeCookie(result.id)}:{})}});
}

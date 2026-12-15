import {brochureFormOrigin as requestIsSameOrigin} from '../../../../../lib/brochure';
import {pendingAdminChallenge,exchangeAdminCode,adminSessionCookie,clearAdminChallengeCookie,safeAdminReturn} from '../../../../../lib/admin-auth';
export async function POST(request:Request){
 if(!requestIsSameOrigin(request))return new Response('Invalid request origin',{status:403});const form=await request.formData(),target=safeAdminReturn(form.get('return_to')),id=pendingAdminChallenge(request.headers);const token=await exchangeAdminCode(id,String(form.get('code')||'').trim());
 if(!token){const url=new URL('/admin/login',request.url);url.searchParams.set('return_to',target);url.searchParams.set('error','code');return request.headers.get('accept')?.includes('application/json')?Response.json({redirect:url.pathname+url.search}):Response.redirect(url,303)}
 const json=request.headers.get('accept')?.includes('application/json'),response=new Response(json?JSON.stringify({redirect:target}):null,{status:json?200:303,headers:{...(json?{'Content-Type':'application/json'}:{Location:new URL(target,request.url).toString()}),'Cache-Control':'private, no-store'}});response.headers.set('Set-Cookie',adminSessionCookie(token));response.headers.append('Set-Cookie',clearAdminChallengeCookie());return response;
}

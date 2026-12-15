import {brochureFormOrigin,confirmBrochure,findLead} from '../../../../lib/brochure';
export async function POST(request:Request){
 const json=request.headers.get('accept')?.includes('application/json');
 const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(!brochureFormOrigin(request))return json?reply({message:'Open the confirmation link from your email and try again.'},403):new Response('Open the confirmation link from your email and try again.',{status:403});
 let raw='';try{
 const form=await request.formData();raw=String(form.get('token')||'');if(!/^[a-f0-9]{64}$/.test(raw))return json?reply({message:'This link is invalid. Request a new brochure confirmation.'},400):Response.redirect(new URL('/brochure/confirm',request.url),303);
 const result=await confirmBrochure(raw),lead=await findLead(raw),verified=!!lead?.verified_at&&!lead?.stopped_at,sent=verified&&!!lead?.brochure_sent_at;
 if(json)return reply({verified,sent,message:sent?'Your brochure has been emailed. You can open it here too.':verified?'Your email is confirmed. Open your brochure below; email delivery hasn’t finished. You can retry it.':result.message},verified?200:400);
 return Response.redirect(new URL('/brochure/confirm?t='+encodeURIComponent(raw)+(result.ok?'&sent=1':'&retry=1'),request.url),303);
 }catch{return json?reply({message:'We couldn’t finish sending your brochure. Please try again or email info@tekoto.com.'},503):Response.redirect(new URL('/brochure/confirm?t='+encodeURIComponent(raw)+'&retry=1',request.url),303);}
}

import {rateLimit} from '../../../../lib/brochure';
import { POST as checkContact } from '../../verification/check/route';
import { POST as checkout } from '../../checkout/start/route';
import { db,json } from '../../../../lib/checkout';
import { reservationVersion,fitReservation } from '../../../../lib/reservation-offer';
export async function POST(request:Request){
 const raw=await request.text();if(raw.length>16000)return json({error:'Request too large'},413);
 let input:Record<string,unknown>;try{input=JSON.parse(raw)}catch{return json({error:'Invalid request'},400)}
 if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Invalid request origin'},403);
 if(!input||typeof input!=='object'||Array.isArray(input))return json({error:'Invalid request'},400);
 if(!['stock','batch'].includes(String(input.plan||'batch')))return json({error:'Choose a valid delivery option'},400);
 if(input.plan==='stock')return json({error:'15-day delivery is currently unavailable'},409);
 if(input.termsVersion!==reservationVersion||input.termsAccepted!==true)return json({error:'Review the current reservation terms'},409);
 if(!/^TEKOTO-[a-f0-9-]{36}$/.test(String(input.id||'')))return json({error:'Valid reservation reference required'},400);
 const van=fitReservation((input.van||{}) as Record<string,unknown>);if(!van)return json({error:'Confirm a supported van fit first'},409);
 if((input.reference as {sha256?:string})?.sha256!==van.fitReferenceVersion)return json({error:'Refresh your van fit result before paying'},409);
 if(!await rateLimit(request,'reservation-checkout',30))return json({error:'Please wait before trying checkout again.'},429);
 const check=await checkContact(new Request(request.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:input.email,emailConfirm:input.emailConfirm,phone:input.phone})}));
 if(!check.ok)return check;
 const headers=new Headers(request.headers);headers.set('Content-Type','application/json');headers.set('Cookie',check.headers.get('Set-Cookie')?.split(';')[0]||'');
 return checkout(new Request(request.url,{method:'POST',headers,body:JSON.stringify({provider:input.provider,name:input.name,email:input.email,phone:input.phone,queueTermsAccepted:true,termsVersion:reservationVersion,selection:{...(input.orderNow===true?{orderNow:true,orderNowExtras:Array.isArray(input.orderNowExtras)?input.orderNowExtras.slice(0,10):[]}:{}),reservationOfferVersion:reservationVersion,reservationPreviewId:input.id,queuePlan:input.plan==='stock'?'stock':'batch',van,marketingConsent:input.marketingConsent===true,productEmailConsent:input.productEmailConsent===true,delivery:input.postcode?'delivery':'collection',deliveryPostcode:String(input.postcode||'').trim().slice(0,12),analyticsConsent:input.analyticsConsent===true,googleMeasurement:input.googleMeasurement,openaiAdsConsent:input.openaiAdsConsent===true,extrasInterest:Array.isArray(input.extrasInterest)?input.extrasInterest.slice(0,20):[],registration:String((input.registration as {registration?:string})?.registration||input.registration||'').replace(/[^a-z0-9]/gi,'').toUpperCase().slice(0,10)}})}));
}

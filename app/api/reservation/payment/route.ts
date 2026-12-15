import {customerEmail,requestIsSameOrigin} from '../../../../lib/customer-auth';
import {startReservationPayment} from '../../../../lib/reservation-payment';
import {orderQueue} from '../../../../lib/fit-confirmation';
export async function POST(request:Request){
 if(!requestIsSameOrigin(request))return new Response('Invalid request',{status:403});
 const email=await customerEmail(request);if(!email)return new Response('Sign in to your Tekoto account.',{status:401});
 const f=await request.formData(),queue=orderQueue(f.get('queue')),provider=f.get('provider');if(!queue||!['stripe','paypal'].includes(String(provider)))return new Response('Invalid payment request',{status:400});
 try{const url=await startReservationPayment(queue,email,provider as 'stripe'|'paypal',{stage:String(f.get('stage')||''),agree:f.get('agree')==='on',fit:f.get('fit')==='on',contractHash:String(f.get('contract_hash')||''),extras:f.getAll('extras').map(String),catalogueVersion:String(f.get('catalogue_version')||''),revision:Number(f.get('account_revision'))},new URL(request.url).origin);return Response.redirect(url,303)}catch(e){const u=new URL('/my-tekoto/order',request.url);u.searchParams.set('queue',String(queue));u.searchParams.set('payment_issue',(e instanceof Error?e.message:'Payment needs review.').slice(0,240));return Response.redirect(u,303)}
}

import {db,json} from '../../../../lib/checkout';
import {POST as complete} from '../../checkout/complete/route';
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Invalid origin'},403);
 let input:any;try{input=await request.json()}catch{return json({error:'Invalid request'},400)}
 if(!input||!/^[a-f0-9-]{36}$/.test(input.attempt||'')||!['stripe','paypal'].includes(input.provider))return json({error:'Invalid payment reference'},400);
 const a=await db().prepare('SELECT provider_reference FROM checkout_attempts WHERE id=? AND provider=?').bind(input.attempt,input.provider).first<{provider_reference:string}>();if(!a?.provider_reference)return json({pending:true},202);
 return complete(new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({attempt:input.attempt,provider:input.provider,sessionId:a.provider_reference,token:a.provider_reference})}));
}

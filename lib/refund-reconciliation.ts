import { env } from 'cloudflare:workers';
import { db,paypalLiveToken } from './checkout';
export async function reconcileQueueRefund(queue:number){
 const row=await db().prepare('SELECT provider,provider_payment_id FROM live_queue_entries WHERE queue_number=?').bind(queue).first<{provider:string;provider_payment_id:string}>();if(!row)throw Error('Payment record not found');
 let refundId='',status='';
 if(row.provider==='stripe'){
   const r=await fetch(`https://api.stripe.com/v1/refunds?payment_intent=${encodeURIComponent(row.provider_payment_id)}&limit=100`,{headers:{Authorization:`Bearer ${env.STRIPE_LIVE_SECRET_KEY}`}});const data=await r.json() as {data?:{id:string;status:string;amount:number}[]};if(!r.ok)throw Error('Stripe refund lookup unavailable');
   const successful=(data.data||[]).filter(x=>x.status==='succeeded');if(successful.reduce((sum,x)=>sum+x.amount,0)>=9900){refundId=successful.map(x=>x.id).join(',');status='succeeded';}
 }else{const token=await paypalLiveToken();const r=await fetch(`https://api-m.paypal.com/v2/payments/captures/${encodeURIComponent(row.provider_payment_id)}`,{headers:{Authorization:`Bearer ${token}`}});const data=await r.json() as {status?:string};if(!r.ok)throw Error('PayPal refund lookup unavailable');if(data.status==='REFUNDED'){refundId=row.provider_payment_id;status='COMPLETED';}}
 if(status)await db().prepare("INSERT INTO live_queue_admin(queue_number,stage,refund_provider_id,refund_status,updated_at) VALUES(?,'refunded',?,?,?) ON CONFLICT(queue_number) DO UPDATE SET stage='refunded',refund_provider_id=excluded.refund_provider_id,refund_status=excluded.refund_status,updated_at=excluded.updated_at").bind(queue,refundId,status,new Date().toISOString()).run();
 return status||'No full successful refund reported by provider';
}

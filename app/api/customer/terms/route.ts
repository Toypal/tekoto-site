import { customerEmail } from "../../../../lib/customer-auth";
import { db, json } from "../../../../lib/checkout";
export async function GET(request:Request){
  const email=await customerEmail(request);if(!email)return json({error:'Sign in to see your recorded terms'},401);
  const queue=Number(new URL(request.url).searchParams.get('queue'));
  const row=await db().prepare("SELECT a.selection_json FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id WHERE q.queue_number=? AND lower(a.customer_email)=?").bind(queue,email).first<{selection_json:string}>();
  if(!row)return json({error:'Record not found'},404);
  let s:Record<string,unknown>={};try{s=JSON.parse(row.selection_json);}catch{}
  if(typeof s.queueTermsSnapshot!=='string')return new Response('An exact terms snapshot was not captured for this earlier record. Your original terms are not replaced by today’s terms. Contact info@tekoto.com for the historical record.',{status:200,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
  return new Response(`${s.queueTermsSnapshot}\n\nAccepted at: ${s.queueTermsAcceptedAt}\nSHA-256: ${s.queueTermsHash}`,{headers:{'Content-Type':'text/plain; charset=utf-8','Content-Disposition':`attachment; filename="Tekoto-queue-${queue}-accepted-terms.txt"`,'Cache-Control':'no-store'}});
}

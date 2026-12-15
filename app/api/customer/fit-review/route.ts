import { customerEmail } from "../../../../lib/customer-auth";
import { csrfOkay } from "../../../../lib/admin";
import { db,json } from "../../../../lib/checkout";
import reference from "../../../../public/van-dimension-reference.json";
import {dimensionConfirmation} from "../../../../lib/fit-confirmation";

export async function POST(request:Request){
 if(!csrfOkay(request))return json({error:"Invalid request origin"},403);
 const email=await customerEmail(request);if(!email)return json({error:"Please sign in again."},401);
 let form:FormData;try{form=await request.formData();}catch{return json({error:"Invalid request"},400);}
 const queue=Number(form.get('queue'));if(!Number.isSafeInteger(queue)||queue<13)return json({error:"Invalid queue reference"},400);
 const row=await db().prepare("SELECT a.id,a.selection_json FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number WHERE q.queue_number=? AND lower(a.customer_email)=? AND a.mode='live' AND s.refund_status IS NULL AND s.refund_requested_at IS NULL").bind(queue,email).first<{id:string;selection_json:string}>();
 if(!row)return json({error:"Queue record not found."},404);
 if(form.get('confirmed')!=='on')return json({error:"Confirm that you personally checked the drawing and critical dimensions."},400);
 let selection:Record<string,unknown>;try{selection=JSON.parse(row.selection_json);}catch{return json({error:"Record needs review. Please contact info@tekoto.com."},409);}
 if(dimensionConfirmation(selection))return json({ok:true},200);
 const next={...selection,fitReview:{confirmedAt:new Date().toISOString(),referenceVersion:reference.version,status:'customer_acknowledged_dimensions',acknowledgement:'Customer confirmed the actual van has the space and payload required after checking the drawing, doors, arches, floor length, expansion width and height, and available payload.'}};
 const result=await db().prepare("UPDATE checkout_attempts SET selection_json=? WHERE id=? AND selection_json=?").bind(JSON.stringify(next),row.id,row.selection_json).run();
 if(!result.meta.changes)return json({error:"This record changed. Refresh the page and try again."},409);
 return json({message:"Your dimension-check acknowledgement is recorded. Review your final specification before placing a product order."},200);
}

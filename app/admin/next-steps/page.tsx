import {requireAdminUser} from '../../../lib/admin-auth';
import {isOwner,queueRows} from '../../../lib/admin';
export const dynamic='force-dynamic';
export default async function NextSteps(){
 const user=await requireAdminUser('/admin/next-steps');if(!isOwner(user))return <p>Access denied</p>;
 const rows=await queueRows();
 return <main style={{maxWidth:760,margin:'auto',padding:24,fontFamily:'Arial',lineHeight:1.6}}><a href="/admin/readiness">← Delivery evidence</a><h1>Account-access and next-steps emails</h1><p>Send the missing email once, or safely retry an unsuccessful delivery. This does not create an offer, send a sign-in code, or take money. Refunded queue places are excluded.</p>{rows.filter(r=>!r.refund_status||r.refund_status==='none').map(r=><form key={r.queue_number} method="post" action="/api/admin/readiness"><input type="hidden" name="action" value="send-next-steps"/><input type="hidden" name="queue" value={r.queue_number}/><p>Queue #{r.queue_number} <button>Send or retry next-steps email</button></p></form>)}</main>;
}

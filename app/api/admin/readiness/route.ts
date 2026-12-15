import { owner,csrfOkay,audit } from '../../../../lib/admin';
import { json } from '../../../../lib/checkout';
import { reconcileQueueRefund } from '../../../../lib/refund-reconciliation';
import { sendDocumentMail,mailReady } from '../../../../lib/document-mail';
import { queueContractText } from '../../../../lib/contract-text';
import { deliverMail } from '../../../../lib/mail-jobs';
import { db } from '../../../../lib/checkout';
import { ensureCustomerNextSteps } from '../../../../lib/customer-confirmation';
export async function POST(request:Request){const user=await owner();if(!user)return json({error:'Owner sign-in required'},403);if(!csrfOkay(request))return json({error:'Invalid origin'},403);const f=await request.formData(),action=f.get('action');try{
 if(action==='email-test'){if(!await mailReady())throw Error('Document sender is not ready');const sent=await sendDocumentMail('info@tekoto.com','TEST — Tekoto confirmation and retainable terms','TEST ONLY — no payment was taken and no queue place or order was created.\n\nYour Tekoto confirmation is sent immediately after verified payment. Next stages are sent by email, not a required call.\n\n'+queueContractText,'sender-test-'+crypto.randomUUID());return json({sent,recipient:'info@tekoto.com',testOnly:true});}
 if(action==='reconcile'){const queue=Number(f.get('queue'));if(!Number.isSafeInteger(queue)||queue<13)throw Error('Invalid queue');const status=await reconcileQueueRefund(queue);await audit(queue,user.email,'refund_provider_reconciled',{status});return json({queue,status,moneyMoved:false});}
 if(action==='retry-mail'){const id=String(f.get('id')||'');if(!/^[a-zA-Z0-9_-]{8,120}$/.test(id))throw Error('Invalid mail ID');return json({sent:await deliverMail(id)});}
 if(action==='send-next-steps'){const queue=Number(f.get('queue'));if(!Number.isSafeInteger(queue)||queue<13)throw Error('Invalid queue');const entry=await db().prepare('SELECT q.attempt_id,c.customer_email FROM live_queue_entries q JOIN checkout_attempts c ON c.id=q.attempt_id WHERE q.queue_number=?').bind(queue).first<{attempt_id:string;customer_email:string}>();if(!entry)throw Error('Paid queue place not found');const sent=await ensureCustomerNextSteps(queue,entry.attempt_id,entry.customer_email);await audit(queue,user.email,'next_steps_email_checked',{sent});return json({queue,sent});}
 throw Error('Unknown action');
 }catch(e){return json({error:e instanceof Error?e.message:'Needs review'},409);}}

import {db} from './checkout';
export type AdminNotification={id:string;kind:string;title:string;body:string;href:string;created_at:string;read_at:string|null};
// Derive events from the authoritative records: abandoned/test checkouts are never purchases.
const events=`
SELECT id,'Appointment' kind,title,body,href,created_at FROM funnel_attention
UNION ALL
SELECT 'support:'||id id, CASE WHEN topic='Call request' THEN 'Callback' ELSE 'Message' END kind,
 topic||' · '||name title, message body, '/admin/support#support-'||id href, created_at FROM support_tickets
UNION ALL
SELECT 'reservation:'||q.queue_number,'Reservation','New £99 reservation · '||a.customer_name,
 'Verified '||q.provider||' payment · Customer #'||q.queue_number,'/admin#queue-'||q.queue_number,q.paid_at
 FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id WHERE a.mode='live'
UNION ALL
SELECT 'payment:'||p.id,'Payment','Payment received · '||a.customer_name,
 printf('£%.2f',p.amount/100.0)||' · '||p.stage||' · '||p.provider,'/admin#queue-'||p.queue_number,p.paid_at
 FROM reservation_payments p JOIN live_queue_entries q ON q.queue_number=p.queue_number JOIN checkout_attempts a ON a.id=q.attempt_id
 WHERE p.status='paid' AND p.paid_at IS NOT NULL AND a.mode='live'
UNION ALL
SELECT 'extras:'||json_extract(j.value,'$.id'),'Extras','Extras order confirmed · '||a.customer_name,
 'New optional extras · review the revised specification and instalments.','/admin#queue-'||r.queue_number,p.paid_at
 FROM reservation_accounts r JOIN checkout_attempts a ON a.id=r.attempt_id JOIN json_each(r.state_json,'$.extraPlans') j
 JOIN reservation_payments p ON p.id=json_extract(j.value,'$.paymentId') AND p.queue_number=r.queue_number
 WHERE a.mode='live' AND p.status='paid'
UNION ALL
SELECT 'order:'||r.queue_number,'Order','Order accepted · '||a.customer_name,
 'The customer has accepted their product order. Review payment and fulfilment.','/admin#queue-'||r.queue_number,json_extract(r.state_json,'$.acceptedAt')
 FROM reservation_accounts r JOIN checkout_attempts a ON a.id=r.attempt_id WHERE a.mode='live' AND json_extract(r.state_json,'$.acceptedAt') IS NOT NULL
UNION ALL
SELECT 'refund:'||s.queue_number||':'||s.refund_requested_at,'Attention','Refund request · '||a.customer_name,
 'Review the customer request and payment record.','/admin#queue-'||s.queue_number,s.refund_requested_at
 FROM live_queue_admin s JOIN live_queue_entries q ON q.queue_number=s.queue_number JOIN checkout_attempts a ON a.id=q.attempt_id
 WHERE a.mode='live' AND s.refund_requested_at IS NOT NULL AND COALESCE(s.refund_status,'') NOT IN ('refunded','completed','succeeded')
UNION ALL
SELECT 'mail:'||id||':'||attempts,'Attention','Email needs attention',subject,'/admin/readiness',updated_at
 FROM customer_mail_jobs WHERE status='review_required'
UNION ALL
SELECT 'brochure:'||id,'Brochure','Brochure request · '||name,
 CASE WHEN brochure_sent_at IS NULL THEN 'Email confirmed; brochure delivery needs checking.' ELSE 'Email confirmed and brochure sent.' END,
 '/admin/catalogue',strftime('%Y-%m-%dT%H:%M:%fZ',verified_at/1000.0,'unixepoch') FROM website_brochure_leads WHERE verified_at IS NOT NULL
UNION ALL
SELECT 'meta-import:'||id,'Meta leads',new_count||' Meta enquiries imported','Open the customer list to review the imported Meta form submissions.','/admin/catalogue',imported_at FROM meta_lead_imports WHERE new_count>0
UNION ALL
SELECT 'operation:'||id||':'||revision,'Operations',json_extract(payload_json,'$.title'),
 COALESCE(json_extract(payload_json,'$.notes'),'')||' · '||json_extract(payload_json,'$.priority')||' priority',
 '/admin/operations',updated_at FROM ops_actions WHERE json_extract(payload_json,'$.status') IN ('open','in_progress') AND json_extract(payload_json,'$.priority') IN ('critical','high')
UNION ALL
SELECT 'overdue:'||r.queue_number||':'||json_extract(j.value,'$.id'),'Attention','Payment overdue · '||a.customer_name,
 json_extract(j.value,'$.label')||' · due '||substr(json_extract(j.value,'$.dueAt'),1,10),'/admin#queue-'||r.queue_number,json_extract(j.value,'$.dueAt')
 FROM reservation_accounts r JOIN checkout_attempts a ON a.id=r.attempt_id JOIN json_each(r.state_json,'$.schedule') j
 LEFT JOIN live_queue_admin s ON s.queue_number=r.queue_number
 WHERE a.mode='live' AND json_extract(j.value,'$.dueAt') < strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND s.refund_requested_at IS NULL AND COALESCE(s.refund_status,'')='' AND NOT EXISTS(SELECT 1 FROM reservation_payments p WHERE p.queue_number=r.queue_number AND p.stage=json_extract(j.value,'$.id') AND p.status='paid')`;
export async function notifications(email:string){
 const database=db();const [rows,count]=await Promise.all([
 database.prepare(`WITH events AS (${events}) SELECT e.*,r.read_at FROM events e LEFT JOIN admin_notification_reads r ON r.event_id=e.id AND r.admin_email=? ORDER BY r.read_at IS NOT NULL,e.created_at DESC,e.id LIMIT 250`).bind(email).all<AdminNotification>(),
 database.prepare(`WITH events AS (${events}) SELECT COUNT(*) total,SUM(CASE WHEN r.event_id IS NULL THEN 1 ELSE 0 END) unread FROM events e LEFT JOIN admin_notification_reads r ON r.event_id=e.id AND r.admin_email=?`).bind(email).first<{total:number;unread:number}>()
 ]);return {items:rows.results,unread:Number(count?.unread||0),total:Number(count?.total||0)};
}
export async function markNotificationRead(email:string,id:string){
 const result=await db().prepare(`WITH events AS (${events}) INSERT INTO admin_notification_reads(event_id,admin_email,read_at) SELECT id,?,? FROM events WHERE id=? ON CONFLICT DO NOTHING`).bind(email,new Date().toISOString(),id).run();return result.meta.changes;
}

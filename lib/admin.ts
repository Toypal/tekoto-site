import {db} from './checkout';
import {getAdminUser,isVerifiedAdmin,adminEmail} from './admin-auth';
export const ownerEmail=adminEmail;
export function isOwner(user:object|null){return isVerifiedAdmin(user)}
export async function owner(){return getAdminUser()}

export type QueueRow = {
  queue_number: number; attempt_id: string; provider: "stripe" | "paypal";
  provider_payment_id: string; paid_at: string; customer_name: string;
  customer_email: string; customer_phone: string | null; selection_json: string;
  stage: string | null; invited_at: string | null; offer_due_at: string | null;
  first_paid_at: string | null; second_due_at: string | null;
  second_paid_at: string | null; final_due_at: string | null;
  final_paid_at: string | null; delivery_estimate: string | null;
  refund_requested_at: string | null; refund_provider_id: string | null;
  refund_status: string | null;
  customer_reference: string | null; confirmation_status: string | null;
  offer_mail_status: string | null; workflow_json: string | null; promo_code: string | null; promo_discount_pence: number | null;
};

export async function queueRows(): Promise<QueueRow[]> {
  const result = await db().prepare(`SELECT q.*, a.customer_name, a.customer_email, a.customer_phone, a.selection_json,
    s.stage, s.invited_at, s.offer_due_at, s.first_paid_at, s.second_due_at,
    s.second_paid_at, s.final_due_at, s.final_paid_at, s.delivery_estimate,
    s.refund_requested_at, s.refund_provider_id, s.refund_status,
    c.reference AS customer_reference, c.status AS confirmation_status,
    w.state_json AS workflow_json, m.status AS offer_mail_status, p.code AS promo_code, p.discount_pence AS promo_discount_pence
    FROM live_queue_entries q JOIN checkout_attempts a ON a.id = q.attempt_id
    LEFT JOIN live_queue_admin s ON s.queue_number = q.queue_number
    LEFT JOIN order_workflows w ON w.queue_number=q.queue_number
    LEFT JOIN customer_mail_jobs m ON m.id=('order-'||q.queue_number||'-offer')
    LEFT JOIN queue_confirmation_emails c ON c.queue_number = q.queue_number
    LEFT JOIN promo_reservations p ON p.attempt_id = q.attempt_id AND p.status = 'paid'
    ORDER BY q.queue_number DESC`).all<QueueRow>();
  return result.results;
}

export function csrfOkay(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin === new URL(request.url).origin) return true;
  return origin === "null" &&
    request.headers.get("sec-fetch-site") === "same-origin" &&
    request.headers.get("sec-fetch-mode") === "navigate";
}

export async function audit(queue: number, actor: string, action: string, details: unknown) {
  await db().prepare("INSERT INTO admin_audit (id, queue_number, actor_email, action, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), queue, actor, action, JSON.stringify(details), new Date().toISOString()).run();
}

import {isReservation,reservationReceipt} from './reservation-account';
import { env } from "cloudflare:workers";
import { recordedQueueCohort } from "./queue-cohort";
import { queueMail } from "./mail-jobs";

function database(): D1Database {
  if (!env.DB) throw new Error("Queue database is not configured");
  return env.DB;
}

export function queueReference(queue: number, attemptId: string): string {
  return `TK-Q-${String(queue).padStart(6, "0")}-${attemptId.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

export async function ensureCustomerNextSteps(queue:number,attemptId:string,recipient:string):Promise<boolean>{
  const paid=await database().prepare("SELECT q.queue_number, a.refund_status,json_extract(t.selection_json,'$.fitReview.status') AS fit_status,json_extract(t.selection_json,'$.queuePlan') AS queue_plan FROM live_queue_entries q JOIN checkout_attempts t ON t.id=q.attempt_id LEFT JOIN live_queue_admin a ON a.queue_number=q.queue_number WHERE q.queue_number=? AND q.attempt_id=?").bind(queue,attemptId).first<{queue_number:number;refund_status:string|null;queue_plan?:string;fit_status?:string}>();
  if(!paid || (paid.refund_status && paid.refund_status!=='none')) return false;
  const request=await database().prepare('SELECT selection_json FROM checkout_attempts WHERE id=?').bind(attemptId).first<{selection_json:string}>();
  try{if(isReservation(JSON.parse(request?.selection_json||'{}')))return true;}catch{}
  const reference=queueReference(queue,attemptId);
  return queueMail(`queue-next-steps-${queue}`,queue,recipient,`Your Tekoto account and next steps · queue #${queue}`,[
    `Your Tekoto queue place #${queue} is confirmed. Reference: ${reference}.`,'',
    '1. OPEN YOUR ACCOUNT','Go to https://tekoto.com/my-tekoto and enter the payment email used for this purchase. Select “Send sign-in code”, then use the six-digit code from that email. Codes are sent when requested, not automatically with your payment. They expire after 10 minutes. Never share your code.','',
    paid.fit_status==='customer_acknowledged_dimensions'?'2. YOUR VAN CONFIRMATION':'2. CHECK YOUR VAN',`Open your dimension checklist: https://tekoto.com/my-tekoto/order?queue=${queue}`,paid.fit_status==='customer_acknowledged_dimensions'?'Your van measurement confirmation is already recorded. Your account shows the dimension drawing and the status of your written offer.':'Check the doors, wheel arches, floor length, expanded width and height, and payload of your own van. Choose “Confirm my dimensions and continue”. If your written offer is ready, review it and pay the amount shown in secure checkout. If not, your confirmation is saved and we’ll email you when your offer is ready.','',
    '3. YOUR WRITTEN OFFER',paid.queue_plan==='stock'?'You joined the UK ready-stock queue, not a production batch. We will email you when a system and handover slot are available. If you proceed, your £99 comes off £9,995 and the balance is £9,896. You can decline or request a refund instead.':'We will email your written offer and payment schedule before any product-order payment. You do not need to pay anything further now. When an offer is issued, the first 45% product payment is due within 3 calendar days; your £99 is credited against it. Your offer gives the batch estimate. We confirm later payment dates as milestones are reached. No call is required.','',
    'Your £99 queue payment is fully refundable on request before accepting a product order, with no questions asked. Reply to info@tekoto.com with your reference; a refund ends your queue place.','',
    'Tekoto · Heartoid Ltd · info@tekoto.com'
  ].join('\n'));
}

export async function ensureCustomerConfirmation(queue: number, attemptId: string, recipient: string): Promise<void> {
  if (!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET) return;
  const reference = queueReference(queue, attemptId);
  const stored = await database().prepare("SELECT selection_json FROM checkout_attempts WHERE id=?").bind(attemptId).first<{selection_json:string}>();
  let selected:Record<string,unknown>={}; try{selected=JSON.parse(stored?.selection_json||'{}');}catch{}
  // Order-now customers get one combined order confirmation from lib/order-now.ts instead.
  if(isReservation(selected)&&selected.orderNow)return;
  if(isReservation(selected)){await reservationReceipt(queue,attemptId,recipient);return;}
  if(typeof selected.queueTermsSnapshot==='string'){
    const body=[`Your £99 Tekoto queue payment is confirmed.`,`Queue place: #${queue}`,`Reference: ${reference}`,`Amount paid: £99.00`,`Your account: https://tekoto.com/my-tekoto`,'',
      'NEXT STEP','We will email your written offer and payment schedule before any product-order payment. No call is required.','',
      'YOUR VAN FIT', ...(selected.fitReview ? ['Your van measurement confirmation was recorded before this reservation.'] : []),
      'Drawing: https://tekoto.com/images/system-dimensions.webp','Allow more than 2,800 mm of floor length. The closed drawing is 1,300 mm wide and 1,730 mm high. The supplier manual lists 1,750 mm high. Allow loading clearance around the module. At the cabinet you need 1,780 mm of usable width and at least 1,860 mm of clear height. The supplier manual lists 700 kg for the modules. Check available payload with occupants, water and luggage.','',
      ...(typeof selected.agreementPreview==='string'?['YOUR STANDARD PRODUCT AGREEMENT — FOR REVIEW, NOT A PAYMENT REQUEST',selected.agreementPreview,'Your personal offer will confirm your total and dates before you order.','']:[]),'YOUR RETAINABLE QUEUE TERMS',selected.queueTermsSnapshot,'',`Accepted version: ${selected.queueTermsVersion}`,`Accepted at: ${selected.queueTermsAcceptedAt}`,`SHA-256: ${selected.queueTermsHash}`,'','For help or a full queue refund before accepting a product order, reply to this email. Tekoto · Heartoid Ltd · info@tekoto.com'].join('\n');
    const sent=await queueMail(`queue-confirmation-${queue}`,queue,recipient,`Your Tekoto £99 queue place #${queue} · ${reference}`,body);
    await database().prepare("INSERT INTO queue_confirmation_emails(queue_number,reference,recipient,status,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(queue_number) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at").bind(queue,reference,recipient,sent?'sent':'review_required',new Date().toISOString()).run();
    try{await ensureCustomerNextSteps(queue,attemptId,recipient);}catch{console.error('Tekoto next-steps email needs review',queue);}
    return;
  }
  const now = new Date().toISOString();
  const claim = await database().prepare("INSERT INTO queue_confirmation_emails (queue_number, reference, recipient, status, updated_at) VALUES (?, ?, ?, 'sending', ?) ON CONFLICT DO NOTHING")
    .bind(queue, reference, recipient, now).run();
  if (!claim.meta.changes) return;
  try {
    const attempt = await database().prepare("SELECT selection_json FROM checkout_attempts WHERE id = ?").bind(attemptId).first<{selection_json:string}>();
    const cohort = attempt ? recordedQueueCohort(attempt.selection_json) : null;
    const response = await fetch(env.TEKOTO_MAIL_WEBHOOK_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "customer_queue_confirmation", secret: env.TEKOTO_MAIL_WEBHOOK_SECRET, queue, reference, recipient, amountPaidPence: 9900, cohort }),
      signal: AbortSignal.timeout(8000),
    });
    const accepted = response.ok && (await response.text()).trim() === "sent";
    await database().prepare("UPDATE queue_confirmation_emails SET status = ?, updated_at = ? WHERE queue_number = ?")
      .bind(accepted ? "sent" : "review_required", new Date().toISOString(), queue).run();
    if (!accepted) console.error("TekoTo customer confirmation needs review", queue);
  } catch (error) {
    await database().prepare("UPDATE queue_confirmation_emails SET status = 'review_required', updated_at = ? WHERE queue_number = ?")
      .bind(new Date().toISOString(), queue).run();
    console.error("TekoTo customer confirmation needs review", queue, error instanceof Error ? error.message : "unknown");
  }
}

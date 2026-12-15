import {requireAdminUser} from '../../../lib/admin-auth';
import { isOwner } from "../../../lib/admin";
import {SupportReadTracker} from '../notifications';
import { db } from "../../../lib/checkout";

export const dynamic = "force-dynamic";

type Ticket = { id: string; name: string; email: string; queue_number: number | null; topic: string; message: string; status: string; created_at: string; notification_status:string|null; notification_attempts:number|null };

export default async function SupportPage({searchParams}:{searchParams:Promise<{notification?:string}>}) {
  const user = await requireAdminUser("/admin/support");
  if (!isOwner(user)) return <main style={{ padding: 32 }}><h1>Access denied</h1></main>;
  const notice=(await searchParams).notification;
  const tickets = await db().prepare("SELECT t.*,m.status AS notification_status,m.attempts AS notification_attempts FROM support_tickets t LEFT JOIN customer_mail_jobs m ON m.id=('support-owner-'||t.id) ORDER BY t.created_at DESC LIMIT 200").all<Ticket>();
  return <><SupportReadTracker/><main style={{ maxWidth: 1000, margin: "auto", padding: 24, color: "#153c3e", fontFamily: "Arial,sans-serif" }}>
    <p><a href="/admin">← Owner admin</a></p><h1>Callbacks and support messages</h1><p>Every request is saved here. Owner notifications go to <strong>info@tekoto.com</strong>.</p>{notice&&<p role="status">{notice==='sent'?'Notification sent to info@tekoto.com.':'The request is saved, but its email notification still needs attention.'}</p>}<p>Reply from info@tekoto.com. Verify the payment in the queue and provider records before any refund. A message alone never authorises a refund.</p>
    {tickets.results.length === 0 && <p>No support messages yet.</p>}
    {tickets.results.map(t => <article id={`support-${t.id}`} data-notification-id={`support:${t.id}`} key={t.id} style={{ border: "1px solid #cadbd6", borderRadius: 14, padding: 20, margin: "16px 0", overflowWrap: "anywhere" }}>
      <h2 style={{ marginTop: 0 }}>{t.topic} · {t.name}</h2>
      <p>{new Date(t.created_at).toLocaleString("en-GB", { timeZone: "Europe/London" })} · {t.queue_number ? `Queue #${t.queue_number}` : "No queue number supplied"} · Ref {t.id.slice(0, 8).toUpperCase()}</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{t.message}</p><p><strong>Email notification: </strong>{t.notification_status==='sent'?'Sent to info@tekoto.com':t.notification_status==='sending'?'Sending':'Needs attention — request safely stored'}</p>{t.notification_status!=='sent'&&<form method="post" action="/api/admin/support"><input type="hidden" name="id" value={t.id}/><button>{t.notification_status?'Retry email notification':'Send email notification'}</button></form>}
      <a href={`mailto:${encodeURIComponent(t.email)}?subject=${encodeURIComponent(`Tekoto support ${t.id.slice(0, 8).toUpperCase()}`)}`}>Reply to {t.email}</a>
    </article>)}
  </main></>;
}

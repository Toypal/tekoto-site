import {requireAdminUser} from '../../../lib/admin-auth';
import { isOwner, queueRows } from "../../../lib/admin";

export const dynamic = "force-dynamic";

function text(value: unknown) { return typeof value === "string" && value.trim() ? value.trim() : "—"; }
function date(value: string | null) { return value ? value.slice(0, 10) : "—"; }

export default async function CustomerReport() {
  const user = await requireAdminUser("/admin/report");
  if (!isOwner(user)) return <main><h1>Access denied</h1></main>;
  const rows = await queueRows();
  return <main style={{ fontFamily: "Arial, sans-serif", color: "#153c3e", maxWidth: 1280, margin: "auto", padding: "30px 20px" }}>
    <a href="/admin">← Queue administration</a>
    <h1>Customer report</h1>
    <p>Paid £99 queue places only. Later payment dates and stages are working records entered in the admin panel.</p>
    <p>{rows.length} record{rows.length === 1 ? "" : "s"} shown.</p>
    {rows.length === 0 && <p>No paid queue places yet.</p>}
    {rows.map(row => {
      let selection: Record<string, unknown> = {};
      try { selection = JSON.parse(row.selection_json); } catch { /* show available payment fields */ }
      const van = selection.van && typeof selection.van === "object" ? selection.van as Record<string, unknown> : {};
      const name = row.customer_name.trim().split(/\s+/);
      return <section key={row.queue_number} id={`queue-${row.queue_number}`} style={{ border: "1px solid #cadbd6", borderRadius: 14, padding: 20, margin: "18px 0", background: "white" }}>
        <h2>Queue #{row.queue_number} · {row.customer_name}</h2>
        <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <div><dt>Given name</dt><dd>{text(selection.firstName) !== "—" ? text(selection.firstName) : text(name[0])}</dd></div>
          <div><dt>Family name</dt><dd>{text(selection.lastName) !== "—" ? text(selection.lastName) : text(name.slice(1).join(" "))}</dd></div>
          <div><dt>Email</dt><dd><a href={`mailto:${row.customer_email}`}>{row.customer_email}</a></dd></div>
          <div><dt>Mobile</dt><dd>{text(row.customer_phone)}</dd></div>
          <div><dt>Van</dt><dd>{[van.make, van.model, van.body].map(text).filter(v => v !== "—").join(" · ") || "—"}</dd></div>
          <div><dt>Finish</dt><dd>{text(selection.finish)}</dd></div>
          <div><dt>Queue</dt><dd>{selection.queuePlan==='stock'?'UK ready stock':'Production batch'}</dd></div>
          <div><dt>Fulfilment</dt><dd>{selection.delivery === "delivery" ? "UK delivery" : selection.delivery === "collection" ? "Self-collection" : "—"}</dd></div>
          <div><dt>£99 payment</dt><dd>{row.provider.toUpperCase()} · {date(row.paid_at)}</dd></div>
          <div><dt>Customer reference</dt><dd>{row.customer_reference || "—"}</dd></div>
          <div><dt>Confirmation email</dt><dd>{row.confirmation_status || "not attempted"}</dd></div>
          <div><dt>Introductory offer</dt><dd>{row.promo_code ? `${row.promo_code} · £${((999500 - (row.promo_discount_pence || 0)) / 100).toLocaleString("en-GB")} system price` : "—"}</dd></div>
          <div><dt>Stage</dt><dd>{text(row.stage || "queued").replaceAll("_", " ")}</dd></div>
          <div><dt>Batch invitation / expiry</dt><dd>{date(row.invited_at)} / {date(row.offer_due_at)}</dd></div>
          <div><dt>First payment</dt><dd>{date(row.first_paid_at)}</dd></div>
          <div><dt>Second payment</dt><dd>Due {date(row.second_due_at)} · Paid {date(row.second_paid_at)}</dd></div>
          <div><dt>Final payment</dt><dd>Due {date(row.final_due_at)} · Paid {date(row.final_paid_at)}</dd></div>
          <div><dt>Delivery estimate</dt><dd>{text(row.delivery_estimate)}</dd></div>
          <div><dt>Refund</dt><dd>{text(row.refund_status || (row.refund_requested_at ? "requested" : "none"))}</dd></div>
        </dl>
        <a href={`/admin#queue-${row.queue_number}`}>Open queue record →</a>
      </section>;
    })}
  </main>;
}

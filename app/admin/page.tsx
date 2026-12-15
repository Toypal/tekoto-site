import {ReservationOrder} from './reservation-order';
import {isReservation} from '../../lib/reservation-account';
import {separateFreight} from "../../lib/product-agreement";
import {requireAdminUser} from '../../lib/admin-auth';
import { isOwner, queueRows } from "../../lib/admin";
import { db } from "../../lib/checkout";
import { CustomerOrder,StandardOfferSetup } from "./customer-order";
import { readSharedOffer } from "../../lib/standard-offer";
import type { OrderState } from "../../lib/order-workflow";
import Link from "next/link";

export const dynamic = "force-dynamic";

const styles = {
  page: { fontFamily: "Arial, sans-serif", color: "#153c3e", maxWidth: 1180, margin: "0 auto", padding: "32px 20px" },
  card: { border: "1px solid #cadbd6", borderRadius: 16, padding: 20, marginBottom: 22, background: "white" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 },
  label: { display: "grid", gap: 6, fontSize: 14 },
  input: { padding: 10, borderRadius: 7, border: "1px solid #a8beb8", maxWidth: "100%" },
  button: { background: "#103c3e", color: "white", border: 0, borderRadius: 8, padding: "11px 16px", cursor: "pointer" },
} as const;
const date = (value: string | null) => value ? value.slice(0, 10) : "—";
const pounds = (pence: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 2 }).format(pence / 100);

export default async function AdminPage() {
  const user = await requireAdminUser("/admin");
  if (!isOwner(user)) return <main style={styles.page}><h1>Access denied</h1><p>This panel is restricted to the TekoTo owner.</p></main>;
  const [rows,settings] = await Promise.all([queueRows(),readSharedOffer()]);
  const testRefunds = await db().prepare(`SELECT COUNT(*) AS count FROM checkout_attempts a
    JOIN queue_entries q ON q.attempt_id = a.id
    WHERE a.mode = 'live_test_1gbp' AND q.paid_at IS NOT NULL`).first<{ count: number }>();
  const testReviews = await db().prepare(`SELECT COUNT(*) AS count FROM checkout_attempts WHERE mode = 'live_test_refund_review'`).first<{ count: number }>();
  const promos = await db().prepare(`SELECT p.code, p.enabled, p.discount_pence, p.max_redemptions,
    (SELECT COUNT(*) FROM promo_reservations r WHERE r.code = p.code AND r.status = 'paid') AS paid,
    (SELECT COUNT(*) FROM promo_reservations r WHERE r.code = p.code AND r.status = 'reserved' AND r.expires_at > ?) AS held
    FROM promo_settings p ORDER BY p.created_at DESC, p.code`).bind(new Date().toISOString()).all<{
      code:string;enabled:number;discount_pence:number;max_redemptions:number|null;paid:number;held:number;
    }>();
  return <><main style={styles.page}>
    <header style={{ display: "flex", justifyContent: "space-between", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
      <div><Link href="/">← TekoTo website</Link><h1>Tekoto · customer administration</h1><p>Manage reservations, payment deadlines and customer progress here.</p></div>
      <form method="post" action="/api/admin/login/logout"><button style={styles.button}>Sign out</button></form>
    </header>
    <p><a href="/admin/catalogue" style={{fontWeight:700,textDecoration:"underline"}}>Customer enquiries · Meta forms and website brochures</a></p>
    <details style={{ ...styles.card, background: "#f0f5f2" }}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>☰ Menu</summary>
      <nav aria-label="Admin menu" style={{ display: "flex", gap: 22, flexWrap: "wrap", paddingTop: 14 }}>
        <a href="/admin">Queue and payments</a>
        <a href="/admin/reservation-preview">Preview new customer account</a>
        <a href="/admin/report">Customer report</a>
        <a href="/admin/support">Support messages</a>
        <a href="/admin/catalogue">Customer enquiries · Meta &amp; website</a>
        <a href="/admin/payment-test">Payment tests</a>
        <a href="#customer-orders">Customer orders and offers</a>
        <a href="#standard-offer">Standard offer settings</a>
        <a href="/admin/readiness">Readiness and email evidence</a>
      </nav>
    </details>
    <div id="customer-orders" style={{ ...styles.card, background: "#f0f5f2" }}><strong>Customer orders · {rows.length} paid reservations</strong><p>New reservations use the saved 20% / 25% / 35% / 20% schedule. Earlier customers retain their agreed terms.</p></div>
    {rows.length === 0 && <div style={styles.card}><h2>No live paid places yet</h2><p>Customer details appear here only after payment is confirmed and a number is issued.</p></div>}
    {rows.map(row => {
      let selection: Record<string, unknown> = {};
      try { selection = JSON.parse(row.selection_json); } catch { /* retain raw record without rendering it */ }
      if(isReservation(selection))return <ReservationOrder key={row.queue_number} row={row}/>;
      const delivery = selection.delivery === "delivery";
      const state:OrderState=row.workflow_json?JSON.parse(row.workflow_json):{};
      const van = selection.van && typeof selection.van === "object" ? selection.van as Record<string, string> : {};
      const canRefund = !!row.refund_requested_at && !row.first_paid_at && !row.refund_status;
      return <section key={row.queue_number} id={`queue-${row.queue_number}`} style={styles.card}>
        <h2>Queue #{row.queue_number} · {row.customer_name}</h2>
        <div style={styles.grid}>
          <p><strong>Email</strong><br/><a href={`mailto:${row.customer_email}`}>{row.customer_email}</a></p>
          <p><strong>Mobile</strong><br/>{row.customer_phone || "—"}</p>
          <p><strong>£99 payment</strong><br/>{row.provider.toUpperCase()} · {date(row.paid_at)}<br/><small>{row.provider_payment_id}</small></p>
          <p><strong>Selection</strong><br/>{van.make || "—"} {van.model || ""} {van.body || ""}<br/>{String(selection.finish || "")} · {delivery ? (separateFreight(selection.queueTermsVersion)?"Interested in optional haulage":"UK delivery") : "Self-collection"}</p>
          <p><strong>Introductory offer</strong><br/>{row.promo_code ? `${row.promo_code} · ${pounds(999500 - (row.promo_discount_pence || 0))} system price` : "None"}</p>
        </div>
        <CustomerOrder row={row} state={state} settings={settings}/>
        {!state.offerAt&&(row.first_paid_at||row.invited_at||row.stage&&row.stage!=="queued")&&<details><summary>Historical queue stage and dates</summary>
        <form method="post" action="/api/admin/queue" style={{ borderTop: "1px solid #dae6e1", paddingTop: 18 }}>
          <input type="hidden" name="queue" value={row.queue_number}/><input type="hidden" name="action" value="update"/>
          <div style={styles.grid}>
            <label style={styles.label}>Stage<select name="stage" defaultValue={row.stage || "queued"} style={styles.input}>{["queued","invited","deferred","order_paid","preparing","shipped","uk_ready","handed_over"].map(v=><option key={v} value={v}>{v.replaceAll("_"," ")}</option>)}</select></label>
            {([ ["invited_at","Batch invitation date"], ["offer_due_at","Offer expiry date"], ["first_paid_at","45% paid date"], ["second_due_at","Second 45% due date"], ["second_paid_at","Second 45% paid date"], ["final_due_at","10% due date"], ["final_paid_at","10% paid date"] ] as const).map(([key,label]) =>
              <label key={key} style={styles.label}>{label}<input type="date" name={key} defaultValue={row[key]?.slice(0,10) || ""} style={styles.input}/></label>)}
            <label style={styles.label}>Delivery estimate / note<input name="delivery_estimate" maxLength={180} defaultValue={row.delivery_estimate || ""} style={styles.input}/></label>
          </div>
          <p><button type="submit" style={styles.button}>Save stage and dates</button></p>
        </form></details>}
        <div style={{ borderTop: "1px solid #dae6e1", paddingTop: 18 }}>
          <h3>£99 queue refund</h3>
          <p>Request recorded: {date(row.refund_requested_at)} · Provider status: {row.refund_status || "not refunded"} {row.refund_provider_id ? `· ${row.refund_provider_id}` : ""}</p>
          {!row.refund_requested_at && !row.first_paid_at && !row.refund_status && <form method="post" action="/api/admin/queue"><input type="hidden" name="queue" value={row.queue_number}/><input type="hidden" name="action" value="refund-request"/><button style={styles.button}>Record customer refund request</button></form>}
          {canRefund && <form method="post" action="/api/admin/queue"><input type="hidden" name="queue" value={row.queue_number}/><input type="hidden" name="action" value="refund"/><p>Review the original £99 transaction, then type <strong>{row.queue_number}</strong> to confirm a full refund to the original payment method.</p><input name="confirm_queue" inputMode="numeric" required style={styles.input}/><button type="submit" style={{ ...styles.button, marginLeft: 10, background: "#8a3d33" }}>Issue £99 refund</button></form>}
          {row.refund_status === "review_required" && <p style={{ color: "#8a3d33" }}>Provider result needs reconciliation. Check its dashboard before taking any further action; do not issue a second refund.</p>}
        </div>
      </section>;
    })}
    <StandardOfferSetup settings={settings}/>
    <section id="promotions" style={styles.card} aria-label="Promotions">
      <h2>Promotions</h2>
      <p>Create codes, set a discount, and close or reopen any promotion. Leave the redemption limit blank for no limit. The £99 queue payment stays the same.</p>
      {(promos.results || []).map(promo => <article key={promo.code} style={{ borderTop: "1px solid #dae6e1", padding: "16px 0" }}>
        <h3>{promo.code}</h3>
        <p>{pounds(promo.discount_pence)} off the £9,995 system price · {pounds(999500 - promo.discount_pence)} offer price including VAT · {promo.enabled ? "Active" : "Inactive"}</p>
        <p><strong>{promo.paid} paid</strong> · {promo.held} temporarily held in checkout · {promo.max_redemptions === null ? "No redemption limit" : `${Math.max(0, promo.max_redemptions - promo.paid - promo.held)} of ${promo.max_redemptions} available`}</p>
        <form method="post" action="/api/admin/promo"><input type="hidden" name="action" value="toggle"/><input type="hidden" name="code" value={promo.code}/><input type="hidden" name="enabled" value={promo.enabled ? "0" : "1"}/><button type="submit" style={styles.button}>{promo.enabled ? "Deactivate promotion" : "Activate promotion"}</button></form>
      </article>)}
      <h3>Add a promotion</h3>
      <form method="post" action="/api/admin/promo" style={styles.grid}>
        <input type="hidden" name="action" value="create"/>
        <label style={styles.label}>Promotion code<input name="code" required minLength={3} maxLength={32} pattern="[A-Za-z0-9_-]+" autoCapitalize="characters" style={styles.input}/></label>
        <label style={styles.label}>Discount in pounds<input name="discount_gbp" type="number" required min="0.01" max="9994.99" step="0.01" style={styles.input}/></label>
        <label style={styles.label}>Maximum redemptions (optional)<input name="max_redemptions" type="number" min="1" step="1" placeholder="No limit" style={styles.input}/></label>
        <div><button type="submit" style={styles.button}>Add active promotion</button></div>
      </form>
    </section>
    <section style={styles.card} aria-label="Owner email alerts">
      <h2>Owner email alerts</h2>
      <p>New £99 payments and saved stage updates email info@tekoto.com. Customer confirmations include the queue ID, queue number, amount paid, and the one-week follow-up message.</p>
      <form method="post" action="/api/admin/email-test"><button type="submit" style={styles.button}>Send a test alert</button></form>
      <form method="post" action="/api/admin/customer-email-test" style={{ marginTop: 12 }}><button type="submit" style={styles.button}>Send a customer-confirmation test to info@tekoto.com</button></form>
    </section>
    <section style={styles.card} aria-label="Refunds">
      <h2>Refunds</h2>
      <p><strong>£1 payment tests:</strong> {testRefunds?.count ?? 0} paid test payment{testRefunds?.count === 1 ? "" : "s"} awaiting your manual refund decision. These tests do not create queue places.</p>
      {(testReviews?.count ?? 0) > 0 && <p role="alert" style={{ color: "#8a3d33" }}><strong>{testReviews?.count} test refund needs provider review.</strong> Check its status in PayPal or Stripe before taking another action.</p>}
      <p><a href="/admin/payment-test" style={{ ...styles.button, display: "inline-block", textDecoration: "none" }}>Open £1 test payments and refunds →</a></p>
      <p><strong>Customer £99 queue payments:</strong> refund controls appear inside each paid queue record below. {rows.length === 0 ? "There are no live website queue payments to refund yet." : "Record the customer's request first, then confirm the refund in that record."}</p>
    </section>
  </main></>;
}

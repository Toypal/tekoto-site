import {ReservationCard} from './reservation-card';
import {isReservation} from '../../lib/reservation-account';
import {separateFreight,appointmentTerms} from '../../lib/product-agreement';
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { customerEmail, customerLoginLink, ownerJourneyPreview, pendingCustomerEmail } from "../../lib/customer-auth";
import SamplePhotos from './sample-photos';
import Login from "./login";
import JourneyPreview from "./journey-preview";
import { db } from "../../lib/checkout";
import { queueReference } from "../../lib/customer-confirmation";
import "./portal.css";
import {dimensionConfirmation,orderQueue} from "../../lib/fit-confirmation";
import CancellationForm from "../../components/cancellation-form";

export const dynamic = "force-dynamic";
// Keep private link parameters off other sites, while allowing the browser to
// identify same-origin form posts for the existing CSRF check. `no-referrer`
// makes navigation POSTs send Origin: null and breaks both resend and verify.
export const metadata: Metadata = { title: "My Tekoto · Queue and order progress", referrer: "same-origin", robots: { index: false, follow: false } };

type RecordRow = {
  queue_number: number; attempt_id: string; paid_at: string; customer_name: string;
  selection_json: string; stage: string | null; invited_at: string | null;
  offer_due_at: string | null; first_paid_at: string | null; second_paid_at: string | null;
  final_paid_at: string | null; delivery_estimate: string | null;
  accepted_at:string|null;offer_at:string|null; refund_requested_at:string|null; refund_status: string | null; promo_code: string | null; promo_discount_pence: number | null;
};

const labels = ["Queue paid", "Batch offer", "First 45%", "Inspection & second 45%", "UK arrival", "Handover"];
const date = (value: string | null) => value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Not set";
const pounds = (pence: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 2 }).format(pence / 100);

function currentStep(row: RecordRow): number {
  if (row.refund_status) return 0;
  const completed = [true, !!row.invited_at, !!row.first_paid_at, !!row.second_paid_at,
    ["uk_ready", "handed_over"].includes(row.stage || ""), row.stage === "handed_over" && !!row.final_paid_at];
  return Math.min(completed.findIndex(done => !done) < 0 ? labels.length - 1 : completed.findIndex(done => !done), labels.length - 1);
}

function stepMessage(row: RecordRow, step: number) {
  if (row.refund_status) return ['succeeded','COMPLETED'].includes(row.refund_status) ? <><h3>Your £99 queue payment was refunded</h3><p>Your queue place has ended. The provider confirmed the refund to the original payment method; contact us if you need help locating the credit.</p></> : <><h3>Refund under review</h3><p>Check the original payment method for the provider&apos;s final refund status. Contact us if you need an update.</p></>;
  if (row.refund_requested_at) return <><h3>Refund requested</h3><p>Your request is being reviewed. No new product payment is available.</p></>;
  if (step === 1) return <><h3>Your £99 queue place is confirmed</h3><p>Check the dimensions in your own van. We’ll email you when your written offer is ready; nothing further is due until then.</p></>;
  if (step === 2) return row.offer_at?<><h3>Your written offer is ready to review</h3><p>Check your dimensions and review the exact price, delivery window and first-payment deadline on your order page.</p></>:<><h3>Your batch invitation is recorded</h3><p>Your order page will show the payment button once your written offer is issued.</p></>;
  if (step === 3) return <><h3>Inspection before the next payment</h3><p>Tekoto has recorded the first product payment. We will share inspection evidence and request the second 45% only when its conditions are met.</p></>;
  if (step === 4) return <><h3>Shipping and UK checks</h3><p>Tekoto has recorded the inspection-stage payment. We will update the shipment reference, arrival and UK checks here when verified.</p></>;
  return <><h3>Handover</h3><p>We will confirm the final amount and handover arrangements in writing. Do not send money until we provide a secure payment request.</p></>;
}

function QueueCard({ row,email }: { row: RecordRow;email:string }) {
  let selection: Record<string, unknown> = {};
  try { selection = JSON.parse(row.selection_json); } catch { /* no private raw JSON in the page */ }
  if(isReservation(selection))return <ReservationCard queue={row.queue_number} email={email}/>;
  const van = selection.van && typeof selection.van === "object" ? selection.van as Record<string, unknown> : {};
  const checked=dimensionConfirmation(selection);
  const nextLabel=row.first_paid_at?'View my order and payments →':!checked?'Check my van dimensions →':row.offer_at?'Review my offer and first payment →':'View my dimension confirmation and offer status →';
  const cohort = typeof selection.queueCohort === "string" ? selection.queueCohort : null;
  const separate = separateFreight(selection.queueTermsVersion);
  const delivery = !separate && selection.delivery === "delivery" ? 25000 : 0;
  const system = 999500 - (row.promo_discount_pence || 0);
  const total = system + delivery;
  const first = Math.round(total * .45), second = Math.round(total * .45), final = total - first - second;
  const stock=selection.queuePlan==='stock';
  const steps=stock?['Queue paid','Fit confirmed','Stock offered','Offer accepted','Balance paid','Handover']:labels;
  const completed = [true, !!row.invited_at, !!row.first_paid_at, !!row.second_paid_at,
    ["uk_ready", "handed_over"].includes(row.stage || ""), row.stage === "handed_over" && !!row.final_paid_at];
  if(stock)completed.splice(0,completed.length,true,!!checked,!!row.offer_at,!!row.accepted_at,!!row.first_paid_at,row.stage==='handed_over');
  const active=stock?completed.indexOf(false):currentStep(row);
  return <article className="portal-record">
    <div className="portal-record-head"><div><p className="portal-eyebrow">YOUR QUEUE PLACE</p><h2>#{row.queue_number}</h2><p>Reference: <strong>{queueReference(row.queue_number, row.attempt_id)}</strong></p></div><span className="portal-pill">£99 paid · {date(row.paid_at)}</span></div>
    <ol className="portal-progress" aria-label="Your journey progress">{steps.map((label, index) => <li key={label} className={completed[index] ? "complete" : index === active ? "current" : "future"} aria-current={index === active ? "step" : undefined}><span className="portal-dot">{completed[index] ? "✓" : index + 1}</span><span>{label}</span></li>)}</ol>
    <section className="portal-current"><p className="portal-eyebrow">CURRENT STEP</p>{cohort && <p><strong>{cohort}</strong> · {stock?'No stock allocated by reservation.':'Your written offer confirms the UK arrival estimate.'}</p>}{stock&&!row.refund_status&&!row.refund_requested_at?<p>{row.first_paid_at?'Your ready-stock balance is paid. No more product payments are due.':row.offer_at?'Your UK stock offer is available. Review the handover details before paying the £9,896 balance.':'We’ll email you when stock and a handover slot are available. Your £99 is refundable before ordering.'}</p>:stepMessage(row, active)}{selection.queueTermsVersion === "2026-11-03" && <ul><li>Pay each instalment by the deadline in your written offer.</li><li>A missed deadline releases your reserved delivery-batch place.</li><li>No automatic next-month transfer. A later place is subject to availability.</li><li>Your refund rights and agreed product-order terms still apply.</li></ul>}{row.delivery_estimate && <p className="portal-estimate"><strong>Latest estimate:</strong> {row.delivery_estimate}. This is an estimate, not a guaranteed date.</p>}</section>
    {!row.refund_status&&!row.refund_requested_at&&<section className="order-next"><h3>{row.first_paid_at?'Follow your order':checked?'Your van dimensions are confirmed':'Next: check your van dimensions'}</h3>{!checked&&!row.first_paid_at&&<p>Use the drawing and checklist for your own van before placing your order. You don’t need to submit measurements.</p>}<a className="order-cta" href={`/my-tekoto/order?queue=${row.queue_number}`}>{nextLabel}</a></section>}
    <div className="portal-columns"><section><h3>Your recorded setup</h3><p><strong>Van:</strong> {[van.make, van.model, van.modelYear, van.body].filter(Boolean).join(" ") || "To confirm"}</p><p><strong>Finish:</strong> {String(selection.finish || "To confirm")}</p><p><strong>Fulfilment:</strong> {stock?'Free collection by appointment in Felixstowe or Southampton. Optional home delivery is quoted separately by postcode.':appointmentTerms(selection.queueTermsVersion) ? "Free collection by appointment in Felixstowe or Southampton. The exact address comes with the appointment; optional home delivery is quoted separately by postcode after the final 10%." : separate ? "Free warehouse collection; optional home delivery quoted separately by postcode after the final 10%" : delivery ? "Inland UK delivery" : "Self-collection"}</p><p><strong>Planning system price:</strong> {pounds(system)}{row.promo_code ? ` with ${row.promo_code}` : ""}</p><p>Final specification and contract price will be confirmed in the written product offer.</p></section>
    <section><h3>Documents and payments</h3><p>✓ £99 payment receipt: {pounds(9900)} · {date(row.paid_at)}</p><p><a href={stock?"/queue-terms?plan=stock":"/#terms"}>Queue terms and refund rights</a> · <a href="/privacy">Privacy notice</a></p><p><a href={`/my-tekoto/order?queue=${row.queue_number}`}>Your written offer, agreement and product payments</a> · <a href={`/api/customer/terms?queue=${row.queue_number}`}>Your recorded queue terms</a></p><details><summary>Planned payment amounts</summary>{stock?<p>Ready-stock system £9,995 including VAT, less your £99 reservation = £9,896. Nothing is charged automatically.</p>:<ul><li>First 45%: {pounds(first)} less the £99 credit = {pounds(first - 9900)}</li><li>Second 45%: {pounds(second)} after inspection</li><li>Final 10%: {pounds(final)} after UK customs clearance, before handover</li></ul>}<p>Planning amounts only. No later payment is due until a written offer confirms the exact amount and conditions.</p></details></section></div>
    <SamplePhotos/>
  </article>;
}

export default async function CustomerPortal({ searchParams }: { searchParams: Promise<{ sent?: string; invalid?: string; change?: string; mail_error?: string; login?: string; section?: string; queue?:string }> }) {
  const params = await searchParams;
  const returnsOpen = params.section === "returns";
  const requestHeaders = await headers();
  const email = await customerEmail(new Request("https://tekoto.com/my-tekoto", { headers: requestHeaders }));
  const destination=orderQueue(params.queue);
  if(email&&destination&&!returnsOpen)redirect('/my-tekoto/order?queue='+destination);
  const loginLink = params.login ? await customerLoginLink(params.login) : null;
  const pendingEmail = params.login ? loginLink?.email || null : pendingCustomerEmail(requestHeaders);
  const preview = email ? await ownerJourneyPreview(email) : false;
  const rows = email ? await db().prepare(`SELECT q.queue_number, q.attempt_id, q.paid_at, a.customer_name, a.selection_json,
    json_extract(w.state_json,\'$.offerAt\') AS offer_at, json_extract(w.state_json,'$.acceptedAt') AS accepted_at, COALESCE(CASE WHEN json_extract(w.state_json,\'$.localDeliveryAt\') IS NOT NULL THEN \'handed_over\' WHEN json_extract(w.state_json,\'$.clearanceAt\') IS NOT NULL THEN \'uk_ready\' END,s.stage) AS stage,
    COALESCE(json_extract(w.state_json,\'$.offerAt\'),s.invited_at) AS invited_at, COALESCE(json_extract(w.state_json,\'$.firstDue\'),s.offer_due_at) AS offer_due_at,
    COALESCE(json_extract(w.state_json,\'$.firstPaid\'),s.first_paid_at) AS first_paid_at, COALESCE(json_extract(w.state_json,\'$.secondPaid\'),s.second_paid_at) AS second_paid_at, COALESCE(json_extract(w.state_json,\'$.finalPaid\'),s.final_paid_at) AS final_paid_at,
    COALESCE(json_extract(w.state_json,\'$.deliveryWindow\'),s.delivery_estimate) AS delivery_estimate, s.refund_requested_at,s.refund_status, p.code AS promo_code, p.discount_pence AS promo_discount_pence
    FROM live_queue_entries q JOIN checkout_attempts a ON a.id = q.attempt_id
    LEFT JOIN live_queue_admin s ON s.queue_number = q.queue_number
    LEFT JOIN order_workflows w ON w.queue_number=q.queue_number
    LEFT JOIN promo_reservations p ON p.attempt_id = q.attempt_id AND p.status = 'paid'
    WHERE lower(a.customer_email) = ? AND a.mode = 'live' ORDER BY q.queue_number DESC`)
    .bind(email).all<RecordRow>() : null;
  return <main className="portal-page"><header className="portal-header"><a className="portal-brand" href="/">Tekoto</a><span>My Tekoto</span>{email && <form method="post" action="/api/customer/logout"><button type="submit">Sign out</button></form>}</header>
    <nav className="portal-section-nav" aria-label="My Tekoto sections"><a href="/my-tekoto" aria-current={!returnsOpen ? "page" : undefined}>Your journey</a><a href="/my-tekoto?section=returns" aria-current={returnsOpen ? "page" : undefined}>Returns &amp; cancellation</a></nav>
    {returnsOpen ? <article className="portal-record"><h1>Returns &amp; cancellation</h1><p>Your £99 queue place is fully refundable on request before accepting a product order. Cancelling ends your queue place. For product orders, the cancellation period, return costs and condition assessment are set out in the <a href="/returns">return terms</a>. Previously agreed terms are preserved.</p><details><summary>Read the return terms</summary><p><a href="/returns">Open cancellation, returns and refunds</a> · No sign-in required.</p><p>We do not currently offer return collection. For change-of-mind product returns, arrange suitable transport and pay the direct return costs, subject to the cost information supplied before your product order. These costs do not apply to valid faulty-goods rejection.</p></details><CancellationForm email={email || ""} name={rows?.results?.[0]?.customer_name || ""} reference={rows?.results?.[0] ? queueReference(rows.results[0].queue_number, rows.results[0].attempt_id) : ""}/></article> : !email ? <Login queue={orderQueue(params.queue)} pendingEmail={params.change === "1" ? null : pendingEmail} loginId={loginLink ? params.login : undefined} expired={!!params.login && (!loginLink || loginLink.expired)} sent={params.sent === "1"} invalid={params.invalid === "1"} mailError={params.mail_error === "1"}/> : <>
      <section className="portal-welcome"><p className="portal-eyebrow">YOUR PRIVATE ACCOUNT</p><h1>Your journey, one step at a time.</h1><p>Signed in as {email}. Completed stages are green. Future stages remain grey until Tekoto verifies them.</p></section>
      {(rows?.results || []).length ? rows!.results.map(row => <QueueCard key={row.queue_number} row={row} email={email!}/>) : preview ? <JourneyPreview/> : <section className="portal-current"><h2>No paid queue place found</h2><p>If your provider charged you, do not pay again. Email info@tekoto.com with your payment email and receipt.</p></section>}
    </>}
    <footer className="portal-footer"><a href="/">Tekoto home</a><a href="mailto:info@tekoto.com">Support</a><a href="/privacy">Privacy</a>{email&&<a href="/my-tekoto/orders">Your reservations and payments</a>}</footer></main>;
}

import {requireAdminUser} from '../../../lib/admin-auth';
import { isOwner } from "../../../lib/admin";
import { db } from "../../../lib/checkout";

export const dynamic = "force-dynamic";

type TestRow = { id:string; provider:string; mode:string; created_at:string; provider_reference:string|null; provider_payment_id:string|null; paid_at:string|null };

export default async function PaymentTestPage({searchParams}:{searchParams:Promise<{refunded?:string;refund_review?:string;refund_error?:string}>}) {
  const user = await requireAdminUser("/admin/payment-test");
  if (!isOwner(user)) return <main><h1>Access denied</h1></main>;
  const notice = await searchParams;
  const result = await db().prepare(`SELECT a.id,a.provider,a.mode,a.created_at,a.provider_reference,q.provider_payment_id,q.paid_at
    FROM checkout_attempts a LEFT JOIN queue_entries q ON q.attempt_id=a.id
    WHERE a.mode LIKE 'live_test_%' ORDER BY a.created_at DESC LIMIT 20`).all<TestRow>();
  return <main style={{maxWidth:850,margin:"5vh auto",padding:24,fontFamily:"Arial,sans-serif",color:"#143d3e"}}>
    <a href="/admin">← Queue administration</a>
    <h1>Owner-only £1 live payment tests</h1>
    <p>The public queue remains £99. These provider transactions are £1 each, never issue a customer queue place, and are recorded separately from the live customer ledger. Paying and refunding moves real money; do the final provider payment and refund confirmation yourself.</p>
    <div style={{display:"flex",gap:12,flexWrap:"wrap",margin:"24px 0"}}>
      <button data-test-provider="stripe" style={{padding:14}}>Start £1 card test</button>
      <button data-test-provider="paypal" style={{padding:14}}>Start £1 PayPal test</button>
    </div>
    <p id="test-status" role="status"></p>
    {notice.refund_error && <p role="alert" style={{padding:12,background:"#fff0dc",borderRadius:8}}>Refund not submitted. {notice.refund_error==="confirmation" ? "Type REFUND in the box next to the payment, then select Issue £1 refund." : "The payment record could not be identified. Return to this page and select the intended payment."} No refund was requested from the payment provider.</p>}
    {notice.refunded && <p role="status" style={{padding:12,background:"#e2f4e8",borderRadius:8}}>Refund request accepted for the selected £1 test payment. Check the provider status for final settlement.</p>}
    {notice.refund_review && <p role="alert" style={{padding:12,background:"#fff0dc",borderRadius:8}}>The refund needs checking in the payment provider’s dashboard. Do not retry it here.</p>}
    <h2>Test records</h2>
    {result.results.length===0 && <p>No £1 test checkouts started.</p>}
    {result.results.map(row=><section id={`test-${row.id}`} key={row.id} style={{border:"1px solid #bfd1cc",borderRadius:12,padding:16,marginBottom:12}}>
      <strong>{row.provider.toUpperCase()} · {row.mode==="live_test_refunded" ? "£1 refund submitted" : row.mode==="live_test_refund_review" ? "£1 refund needs review" : row.paid_at ? "£1 paid" : "Not yet paid"}</strong>
      <p>Started {row.created_at} · {row.mode.replaceAll("_"," ")}</p>
      <small>Attempt {row.id}<br/>Provider payment {row.provider_payment_id||"pending"}</small>
      {row.paid_at && row.mode==="live_test_1gbp" && <form method="post" action="/api/admin/payment-test/refund" style={{marginTop:16}}>
        <input type="hidden" name="attempt" value={row.id}/>
        <label>Type REFUND to confirm this exact £1 test payment <input name="confirm" required autoComplete="off"/></label>
        <button type="submit" style={{marginLeft:10}}>Issue £1 refund</button>
      </form>}
      {row.mode==="live_test_refund_review" && <p>Refund needs provider-dashboard reconciliation. Do not retry automatically.</p>}
    </section>)}
    <script src="/admin-payment-test.js" defer></script>
  </main>;
}

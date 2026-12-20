import CancellationForm from "../../components/cancellation-form";
import "../my-tekoto/portal.css";

export default function Cancellation() {
  return <main style={{maxWidth: 760, margin: "0 auto", padding: "32px 24px 64px", color: "#11383b", fontFamily: "Arial, sans-serif", lineHeight: 1.6}}>
    <a href="/">← Tekoto home</a>
    <h1>Cancel a queue place or product order</h1>
    <p>Your £99 queue payment is fully refundable on request before you accept a product order. You do not need to give a reason. Your queue place ends when you cancel.</p>
    <p>We normally process refunds to the original payment method within 3–7 working days; your payment provider may take longer to show the refund. Any applicable statutory refund deadline still applies.</p>
    <p>For a standard product order, you may cancel before delivery or within 30 days after the day of receipt. <a href="/returns">Read the full return terms</a>.</p>
    <CancellationForm/>
    <p><a href="/my-tekoto?section=returns">Returns &amp; cancellation in My Tekoto</a></p>
  </main>;
}

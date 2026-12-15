"use client";

import { useState } from "react";

const stages = ["Queue paid", "Batch offer", "First 45%", "Inspection & second 45%", "UK arrival", "Handover"];
const content = [
  { title: "Your queue place is confirmed", points: ["Your reference and queue number appear here after a verified £99 payment.", "Sign in with your payment email and one-time code. Select ‘Check my van dimensions’ to see the drawing and checklist.", "Confirm your dimensions to continue. We will email you when your written offer is ready."] },
  { title: "Review your batch offer", points: ["Check the final specification, agreed price and delivery window.", "Read the product agreement and cancellation terms.", "Accept the agreement before the first payment becomes available.", "Pay by the stated deadline to keep the batch place. There is no automatic next-month rollover; any later place is subject to availability."] },
  { title: "First payment · 45%", points: ["Example system price: £7,995 with a £2,000 promotion.", "Example self-collection instalment: £3,597.75.", "Less £99 queue credit: £3,498.75 due.", "A payment receipt and accepted agreement will stay in your account."] },
  { title: "Inspection and second payment · 45%", points: ["Review the inspection report and any agreed corrections.", "Example second instalment: £3,597.75.", "Shipment updates follow once dispatch is confirmed."] },
  { title: "Shipping and UK arrival", points: ["See the shipment reference and latest arrival estimate.", "Follow customs clearance and UK readiness updates.", "Confirm collection or delivery arrangements."] },
  { title: "Final payment and handover · 10%", points: ["Example final instalment: £799.50.", "Complete the agreed handover checks.", "Keep invoices, manuals and warranty information in your account."] },
];

export default function JourneyPreview() {
  const [step, setStep] = useState(0);
  return <article className="portal-record">
    <p className="portal-eyebrow">OWNER JOURNEY PREVIEW</p>
    <h2>Explore the customer journey.</h2>
    <p>This preview uses your earlier £1 payment test. It creates no queue place or product order. The figures below are examples.</p>
    <ol className="portal-progress" aria-label="Preview journey progress">{stages.map((label, index) => <li key={label} className={index < step ? "complete" : index === step ? "current" : "future"} aria-current={index === step ? "step" : undefined}><span className="portal-dot">{index < step ? "✓" : index + 1}</span><span>{label}</span></li>)}</ol>
    <section className="portal-current" aria-live="polite"><p className="portal-eyebrow">PREVIEW STEP {step + 1} OF {stages.length}</p><h3>{content[step].title}</h3><ul>{content[step].points.map(point => <li key={point}>{point}</li>)}</ul></section>
    <div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>← Previous step</button><button type="button" onClick={() => setStep(step === stages.length - 1 ? 0 : step + 1)}>{step === stages.length - 1 ? "Restart preview" : "Preview next step →"}</button></div>
    <p className="portal-help">Production queue · Your offer gives your batch estimate. Allow about 90 days from production start to UK port arrival; handover follows clearance.</p>
  </article>;
}

"use client";

import { useState } from "react";

const topics = [
  { label: "What is included?", answer: "The standard system includes two removable modules, a folding double bed with mattress, sofa, table, storage, sink, water tanks, 40 L portable fridge, portable toilet, folding shower furniture, LED lighting, fire extinguisher and carbon-monoxide alarm. We confirm the written specification before a product order." },
  { label: "Will it fit my van?", answer: "Open Check my van and select your build year and body. The result shows whether it fits and which clearances matter in your van. Confirm the space and payload before the refundable £99 reservation." },
  { label: "How does the £99 queue work?", answer: "Choose the production batch or the UK ready-stock queue. Both cost £99 and neither is a product order. Ready stock is currently unavailable: we’ll notify you when a unit and a handover slot are available. For the production batch: Allow about 90 days from the start of production to UK port arrival, not from your reservation. Sailing and clearance can affect handover; we’ll give you your batch estimate before you order. It is refundable on request before a later product order, or credited towards that order if you proceed. A queue place is not a product order." },
  { label: "When are later payments?", answer: "For the production batch, your £99 comes off the first 45%; the second 45% is due after inspection and the final 10% after shipment and UK customs clearance, before handover. The written offer explains the deadlines and milestones. For ready stock, if you accept a confirmed offer, the balance is £9,896 in one payment. Pay by each stated deadline to keep your delivery-batch place. A missed deadline does not automatically move you to next month; a later place is subject to availability." },
  { label: "I want a refund", answer: "Tell us your queue number and payment email. The owner will check the original payment and handle a refund manually. Please do not pay again while a payment or refund is being checked." },
];

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<(typeof topics)[number] | null>(null);
  const [contact, setContact] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState("");
  const [topic, setTopic] = useState("General question");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSending(true); setResult("");
    try {
      const response = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(fields)) });
      const body = await response.json() as { error?: string; reference?: string };
      if (!response.ok) throw new Error(body.error || "Could not send your message.");
      setResult(`Message received. Reference ${body.reference}. We will reply by email.`);
      form.reset();
    } catch (error) { setResult(error instanceof Error ? error.message : "Could not send your message. Please email info@tekoto.com."); }
    finally { setSending(false); }
  }

  return <div className="tekoto-support">
    {open && <section className="tekoto-support-panel" aria-label="Tekoto support chat">
      <header><div><strong>Tekoto support</strong><small>Quick answers · Messages answered by email</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Close support">×</button></header>
      <div className="tekoto-support-body">
        <p className="tekoto-support-bubble">Hello! Choose a question or send us a message. This is guided help, not a live agent.</p>
        {!contact && <><div className="tekoto-support-topics">{topics.map(item => <button type="button" key={item.label} onClick={() => { setSelected(item); setTopic(item.label); }}>{item.label}</button>)}</div>
          {selected && <p className="tekoto-support-bubble">{selected.answer}</p>}
          <button type="button" className="tekoto-support-contact" onClick={() => setContact(true)}>Still need help? Send a message →</button></>}
        {contact && <form onSubmit={submit} className="tekoto-support-form">
          <label>Name<input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>
          <label>Email for our reply<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          <label>Queue number, if you have one<input name="queueNumber" type="number" min={1} /></label>
          <input name="topic" type="hidden" value={topic} />
          <label>Your question<textarea name="message" minLength={10} maxLength={2000} rows={4} required /></label>
          <label className="tekoto-support-trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <p>We use these details to answer your question. <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy notice</a></p>
          <button type="submit" disabled={sending}>{sending ? "Sending…" : "Send to Tekoto"}</button>
          <button type="button" className="tekoto-support-back" onClick={() => setContact(false)}>← Back to quick answers</button>
        </form>}
        {result && <p role="status" className="tekoto-support-bubble">{result}</p>}
        <p className="tekoto-support-email">Or email <a href="mailto:info@tekoto.com">info@tekoto.com</a>.</p>
      </div>
    </section>}
    <button type="button" className="tekoto-support-launcher" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Close Tekoto support" : "Open Tekoto support"}>
      {open ? <span aria-hidden="true">×</span> : <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h8M8 14.5h5" /></svg>}
    </button>
  </div>;
}

"use client";

import { useState, type FormEvent } from "react";

export default function CancellationForm({ email = "", name = "", reference = "" }: { email?: string; name?: string; reference?: string }) {
  const [notice, setNotice] = useState("");
  const [emailLink, setEmailLink] = useState("");
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = `To: Heartoid Ltd, trading as Tekoto\n338a Regents Park Road, Office 3 and 4, London, N3 2LN\ninfo@tekoto.com\n\nI/We hereby give notice that I/We cancel my/our contract for ${data.get("contract")}.\n\nOrder/queue reference: ${data.get("reference")}\nOrdered on: ${data.get("ordered")}\nReceived on (if applicable): ${data.get("received")}\nName of consumer(s): ${data.get("name")}\nAddress of consumer(s): ${data.get("address")}\nPayment email: ${data.get("email")}\nDate: ${new Date().toLocaleDateString("en-GB")}\n\nSignature of consumer(s): only required if this form is notified on paper.`;
    setNotice(body);
    setEmailLink(`mailto:info@tekoto.com?subject=${encodeURIComponent("Tekoto cancellation request")}&body=${encodeURIComponent(body)}`);
  }
  return <section id="cancellation-form" className="cancellation-form">
    <h2>Cancellation form</h2>
    <p>Use this form only if you wish to cancel. You may instead email a clear request to <a href="mailto:info@tekoto.com">info@tekoto.com</a>. No reason or Tekoto approval is needed to give notice. This form prepares an email; it does not submit a request or issue a refund automatically.</p>
    <p>To: Heartoid Ltd, trading as Tekoto, 338a Regents Park Road, Office 3 and 4, London, N3 2LN; info@tekoto.com.</p>
    <form onSubmit={prepare}>
      <label>I/We give notice that I/We cancel my/our contract for<select name="contract"><option value="a Tekoto £99 queue place">£99 queue place</option><option value="the sale of the Tekoto module system">Tekoto product order</option></select></label>
      <label>Queue or order reference, if available<input name="reference" defaultValue={reference} maxLength={100}/></label>
      <label>Name of consumer(s)<input name="name" defaultValue={name} required autoComplete="name" maxLength={200}/></label>
      <label>Payment email<input name="email" defaultValue={email} type="email" required autoComplete="email" maxLength={254}/></label>
      <label>Address of consumer(s)<textarea name="address" rows={3} autoComplete="street-address" maxLength={1000}/></label>
      <label>Ordered on, if known<input name="ordered" type="date"/></label>
      <label>Received on, if applicable<input name="received" type="date"/></label>
      <button type="submit">Prepare cancellation email</button>
    </form>
    {notice && <div role="status"><h3>Your prepared notice</h3><p>Review the details, then send through your email app or copy the notice into an email to info@tekoto.com. Preparing it here does not send it.</p><textarea aria-label="Prepared cancellation notice" readOnly value={notice} rows={16}/><p><a href={emailLink}>Open email app to send</a></p></div>}
    <p>A signature is needed only for a notice sent on paper. No details entered here are saved or sent by this form.</p>
  </section>;
}

"use client";

import { useEffect } from "react";
import "../my-tekoto/portal.css";

export default function CheckoutResult() {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/checkout-result.js?v=20261203-reservation-live";
    document.body.appendChild(script);
    return () => { script.remove(); };
  }, []);
  return <main style={{ maxWidth: 680, margin: "24px auto", padding: 24, fontFamily: "Arial, sans-serif", color: "#173d3e", lineHeight:1.6 }}>
    <a href="/">Tekoto</a>
    <h1 id="payment-title" style={{fontSize:"clamp(28px, 7vw, 42px)",lineHeight:1.15,margin:"24px 0 16px"}}>Verifying your payment…</h1>
    <p id="payment-message">The result will appear after the payment provider confirms the amount.</p>
    <p><a id="payment-return" href="/#reserve">Return to your setup</a></p>
  </main>;
}

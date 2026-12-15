export default function Login({ queue,pendingEmail, loginId, expired, sent, invalid, mailError }: { queue?:number|null; pendingEmail: string | null; loginId?: string; expired: boolean; sent: boolean; invalid: boolean; mailError: boolean }) {
  const destination=queue?<input type="hidden" name="queue" value={queue}/>:null;
  return <section className="portal-login">
    <p className="portal-eyebrow">YOUR PRIVATE ACCOUNT</p><h1>Follow your Tekoto journey.</h1>
    {expired && <p role="alert">This sign-in code has expired or the link has already been used. Request a new code below.</p>}
    {pendingEmail ? <>
      <p>Payment email: <strong>{pendingEmail}</strong></p>
      {sent && <p role="status">If you have an active account linked to a confirmed queue payment, we’ll email you a six-digit sign-in code. Check your inbox and spam folder. Use the email address on your payment receipt.</p>}
      {mailError && <p role="alert">We could not send your code. Please try again shortly or contact info@tekoto.com.</p>}
      {!expired && <form method="post" action="/api/customer/login/verify">{destination}{loginId && <input type="hidden" name="loginId" value={loginId}/>}<label>Six-digit code<input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" autoFocus/></label><button type="submit">Open my account</button></form>}
      {invalid && <p role="alert">That code was incorrect or expired. You can request a new one.</p>}
      <form method="post" action="/api/customer/login/start" className="portal-resend">{destination}<input type="hidden" name="email" value={pendingEmail}/><button type="submit">Send a new code</button></form>
      <a href={queue?"/my-tekoto?change=1&queue="+queue:"/my-tekoto?change=1"}>Use a different email address</a>
    </> : <>
      <p>Enter the email address used for your £99 payment. If you have an active account linked to a confirmed queue payment, we’ll email you a six-digit sign-in code. No password to remember.</p>
      <form method="post" action="/api/customer/login/start">{destination}<label>Payment email address<input name="email" type="email" required autoComplete="email" autoFocus/></label><button type="submit">Send sign-in code</button></form>
    </>}
    <p className="portal-help">Need help? Email <a href="mailto:info@tekoto.com">info@tekoto.com</a>. Never share a sign-in code with anyone.</p>
  </section>;
}

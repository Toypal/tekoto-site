"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";

// The catalogue is offered only when someone explicitly requests it inside the product gallery.
export default function CatalogueInvite() {
  const dialog = useRef<HTMLDialogElement>(null);
  const origin = useRef("gallery");
  const [status,setStatus] = useState<"idle"|"sending"|"sent"|"error">("idle");
  const [feedback,setFeedback] = useState("");
  useEffect(()=>{
    function click(e:MouseEvent) {
      if(location.hash!=="#compatibility" || !e.isTrusted || !(e.target as Element|null)?.closest?.("[data-email-catalogue]"))return;
      if(dialog.current && !dialog.current.open)dialog.current.showModal();
    }
    const route=()=>{if(location.hash!=="#compatibility")dialog.current?.close();};
    document.addEventListener("click",click);window.addEventListener("hashchange",route);
    return ()=>{document.removeEventListener("click",click);window.removeEventListener("hashchange",route);};
  },[]);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); if(status==="sending")return;
    const data=new FormData(e.currentTarget);
    setStatus("sending");setFeedback("");
    let variant=new URLSearchParams(location.search).get("offer");
    if(!variant)try{variant=sessionStorage.getItem("tekoto-campaign-variant");}catch{}
    try {
      const r=await fetch("/api/brochure/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        name:data.get("name"),phone:data.get("phone"),email:data.get("email"),emailConfirm:data.get("emailConfirm"),consentVersion:"tekoto-brochure-double-opt-in-2026-12-03",
      })});
      const result=await r.json() as {sent?:boolean;requestAccepted?:boolean;message?:string} | null;
      if(!r.ok || result?.sent!==true) throw new Error(result?.message || "We couldn’t send the email. Please try again.");
      setStatus("sent");
      if(result.requestAccepted){
        const tracker=(window as Window & {TekoToTracking?:{adsEvent?:(type:string)=>void;event?:(name:string,data:Record<string,unknown>)=>void}}).TekoToTracking;
        tracker?.adsEvent?.("lead_created");
        tracker?.event?.("generate_lead",{lead_source:"catalogue",currency:"GBP"});
      }
    } catch(err){setStatus("error");setFeedback(err instanceof TypeError?"Connection lost. Please try again.":err instanceof Error?err.message:"Please try again.");}
  }
  return <>
    <dialog ref={dialog} className="tek-invite" aria-labelledby="tek-invite-title" aria-describedby="tek-invite-copy"
      onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.currentTarget.close();}}}>
      <button type="button" className="tek-invite-close" aria-label="Close catalogue invitation" onClick={()=>dialog.current?.close()}>×</button>
      <div className="tek-invite-inner">
        <h2 id="tek-invite-title">{status==="sent"?"Check your inbox":"Get the Tekoto catalogue"}</h2>
        <p id="tek-invite-copy">{status==="sent"?"Confirm your email using the link in your inbox. Your brochure and Tekoto follow-ups will then arrive through Klaviyo.":"See inside both modules, from the kitchen and fold-out double bed to the shower. We’ll email you the photos."}</p>
        {status==="sent"? <a className="button" href="/catalogue">Open the photo catalogue</a> :
        <form onSubmit={submit}>
          <label>First name<input name="name" required maxLength={100} autoComplete="given-name"/></label><label>Phone number<input name="phone" type="tel" required autoComplete="tel"/></label><label htmlFor="tek-catalogue-email">Email address</label>
          <input id="tek-catalogue-email" name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com"/>
          <label>Confirm email<input name="emailConfirm" type="email" required maxLength={254} autoComplete="email"/></label><label className="tek-form-trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
          <button className="button" type="submit" disabled={status==="sending"}>{status==="sending"?"Sending…":"Email me the catalogue"}</button>
          {feedback && <p role="alert">{feedback}</p>}
          <small>Request the brochure and Tekoto product follow-up emails. Confirm your email first. Unsubscribe at any time. <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy notice</a></small>
        </form>}
        <button type="button" className="tek-invite-dismiss" onClick={()=>dialog.current?.close()}>{status==="sent"?"Close":"Not now"}</button>
      </div>
    </dialog>
  </>;
}

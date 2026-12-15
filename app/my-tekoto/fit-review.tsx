"use client";
import {useState} from "react";

export default function FitReview({queue}:{queue:number}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 return <form className="fit-review-form" onSubmit={async e=>{
   e.preventDefault();if(busy)return;const data=new FormData(e.currentTarget);setBusy(true);setError('');
   try{
     const r=await fetch('/api/customer/fit-review',{method:'POST',body:data});
     if(!r.ok){const reply=await r.json() as {error?:string};throw Error(reply.error||'We couldn’t save your confirmation. Please try again.');}
     window.location.assign('/my-tekoto/order?queue='+queue+'&confirmed=1#next-step');
   }catch(err){setError(err instanceof Error?err.message:'Connection lost. Please try again.');setBusy(false);}
 }}>
   <input type="hidden" name="queue" value={queue}/>
   <label className="order-check"><input type="checkbox" name="confirmed" required/><span>I’ve checked my own van against the drawing and dimensions above, including the rear doors, wheel arches, floor length, expanded width and height, and available payload. I confirm my van has the space and payload required.</span></label>
   <button type="submit" disabled={busy}>{busy?'Saving…':'Confirm my dimensions and continue →'}</button>
   {error&&<p role="alert">{error}</p>}
 </form>;
}

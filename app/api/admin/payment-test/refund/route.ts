import { env } from "cloudflare:workers";
import { audit, csrfOkay, owner } from "../../../../../lib/admin";
import { db, json, paypalLiveToken } from "../../../../../lib/checkout";

type TestPaid = { id:string; provider:"stripe"|"paypal"; provider_payment_id:string; mode:string };

export async function POST(request:Request) {
  const user=await owner();
  if(!user)return json({error:"Owner sign-in required"},403);
  if(!csrfOkay(request))return json({error:"Invalid request origin"},403);
  const form=await request.formData();
  const attempt=String(form.get("attempt")||"");
  if(!/^[0-9a-f-]{36}$/.test(attempt))return Response.redirect(new URL("/admin/payment-test?refund_error=invalid_payment",request.url),303);
  if(String(form.get("confirm")||"").trim().toUpperCase()!=="REFUND")return Response.redirect(new URL(`/admin/payment-test?refund_error=confirmation#test-${encodeURIComponent(attempt)}`,request.url),303);
  const row=await db().prepare(`SELECT a.id,a.provider,a.mode,q.provider_payment_id FROM checkout_attempts a
    JOIN queue_entries q ON q.attempt_id=a.id WHERE a.id=? AND a.mode='live_test_1gbp'`).bind(attempt).first<TestPaid>();
  if(!row)return json({error:"Paid £1 test not found or refund already started"},404);
  const claim=await db().prepare("UPDATE checkout_attempts SET mode='live_test_refund_processing' WHERE id=? AND mode='live_test_1gbp'").bind(attempt).run();
  if(!claim.meta.changes)return json({error:"Refund already in progress"},409);
  try{
    await audit(0,user.email,"test_refund_submitted",{attempt,provider:row.provider,amount:"GBP 1.00"});
    let refundId:string;
    if(row.provider==="stripe"){
      const response=await fetch("https://api.stripe.com/v1/refunds",{method:"POST",headers:{Authorization:`Bearer ${env.STRIPE_LIVE_SECRET_KEY}`,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":`tekoto-test-refund-${attempt}`},body:new URLSearchParams({payment_intent:row.provider_payment_id,reason:"requested_by_customer"})});
      const result=await response.json() as {id?:string;amount?:number;currency?:string};
      if(!response.ok||!result.id||result.amount!==100||result.currency!=="gbp")throw Error("Stripe refund needs review");
      refundId=result.id;
    }else{
      const token=await paypalLiveToken();
      const response=await fetch(`https://api-m.paypal.com/v2/payments/captures/${encodeURIComponent(row.provider_payment_id)}/refund`,{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json","PayPal-Request-Id":`tekoto-test-refund-${attempt}`,Prefer:"return=representation"},body:JSON.stringify({amount:{value:"1.00",currency_code:"GBP"}})});
      const result=await response.json() as {id?:string;amount?:{value?:string;currency_code?:string}};
      if(!response.ok||!result.id||result.amount?.value!=="1.00"||result.amount?.currency_code!=="GBP")throw Error("PayPal refund needs review");
      refundId=result.id;
    }
    await db().prepare("UPDATE checkout_attempts SET mode='live_test_refunded' WHERE id=?").bind(attempt).run();
    await audit(0,user.email,"test_refund_provider_response",{attempt,provider:row.provider,refundId});
    return Response.redirect(new URL(`/admin/payment-test?refunded=${encodeURIComponent(attempt)}`,request.url),303);
  }catch{
    await db().prepare("UPDATE checkout_attempts SET mode='live_test_refund_review' WHERE id=?").bind(attempt).run();
    await audit(0,user.email,"test_refund_needs_reconciliation",{attempt,provider:row.provider}).catch(()=>{});
    return Response.redirect(new URL(`/admin/payment-test?refund_review=${encodeURIComponent(attempt)}`,request.url),303);
  }
}

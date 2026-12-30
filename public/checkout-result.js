(async function () {
  const title = document.getElementById('payment-title');
  const message = document.getElementById('payment-message');
  const q = new URLSearchParams(location.search);
  if (q.get('test') === '1') {
    const back = document.getElementById('payment-return');
    if (back) { back.href = '/admin/payment-test'; back.textContent = 'Return to owner payment tests'; }
  }
  const provider = q.get('provider');
  const attempt = q.get('attempt');
  if (!attempt || !provider) { title.textContent = 'Payment reference missing'; return; }
  try {
    let response,data;
    for(let retry=0;retry<12;retry++){
    response = await fetch('/api/checkout/complete', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({provider, attempt, sessionId:q.get('session_id'), token:q.get('token')})
    });
    data = await response.json();
    if(!data.pending)break;
    title.textContent='Confirming your payment…';message.textContent='Please wait. Do not pay again.';
    await new Promise(resolve=>setTimeout(resolve,1500));
    }
    if (!response.ok) throw new Error(data.error || 'Payment is not confirmed');
    if (data.pending) {
      title.textContent = 'Payment is still processing';
      message.textContent = 'Your queue number will appear here after Stripe confirms payment. Please revisit or refresh this page later; do not pay again. If you need help, email info@tekoto.com with the payment email you entered.';
      return;
    }
    if (data.testPayment) {
      title.textContent = '£1 live payment test confirmed';
      message.textContent = 'The provider confirmed your £1 payment. This is an owner-only test: no customer queue place was issued. Return to the owner payment-test panel to inspect the record and test its refund.';
      const eventKey = `tekoto-live-test-payment-${attempt}`;
      if (window.TekoToTracking && !localStorage.getItem(eventKey)) {
        window.TekoToTracking.event('test_purchase', {currency:'GBP',value:1,transaction_id:attempt,event_id:`tekoto-test-${attempt}`,test_mode:true});
        localStorage.setItem(eventKey,'1');
      }
      return;
    }
    title.textContent = data.sandbox ? `Test queue place #${data.queueNumber}` : data.paidPence ? `Your first payment of £${(data.paidPence/100).toLocaleString('en-GB',{minimumFractionDigits:data.paidPence%100?2:0})} is confirmed` : '£99 payment confirmed';
    if (!data.sandbox && data.reference) {
      const reference = document.createElement('p');
      reference.textContent = `Your queue place: #${data.queueNumber} · Reference: ${data.reference}`;
      title.insertAdjacentElement('afterend', reference);
    }
    if (!data.sandbox) {
      const googleKey=`tekoto-google-purchase-dispatched-${attempt}`,metaKey=`tekoto-meta-purchase-queued-${attempt}`;
      let dispatching=false;
      const read=k=>{try{return localStorage.getItem(k)==='1';}catch{return false;}};
      const mark=k=>{try{localStorage.setItem(k,'1');}catch{}};
      const sendPurchase=async()=>{
        const tracker=window.TekoToTracking;if(dispatching||!tracker?.queuePurchase)return;
        dispatching=true;
        try{
          if(data.openaiOrderId && !read('tekoto-openai-'+data.openaiOrderId) && await tracker.adsPurchase?.(data.openaiOrderId))mark('tekoto-openai-'+data.openaiOrderId);
          const result=await tracker.queuePurchase({skip_google:read(googleKey),skip_meta:read(metaKey),purchase_transport:data.googlePurchaseManaged===true?'server':'browser',campaign_variant:data.campaignVariant==='B'?'B':'A',experiment_id:'spring-message-v1',currency:'GBP',value:(data.paidPence?data.paidPence/100:99),transaction_id:attempt,event_id:`tekoto-queue-${attempt}`},()=>mark(googleKey));
          // Google only marks the browser callback, never Meta or a shared queue.
          // Server collection has a separate durable delivery record.
          if(result.metaQueued)mark(metaKey);
        }catch{console.warn('Tekoto purchase measurement is awaiting delivery');}finally{dispatching=false;}
      };
      window.addEventListener('tekoto:tracking-ready',sendPurchase);
      window.addEventListener('tekoto:cookie-choice',sendPurchase);
      sendPurchase();
    }
    message.textContent = data.sandbox
      ? 'Your £99 test payment was verified; no real money was taken. A later product order would start with a 45% payment. We would confirm its delivery estimate before you decide.'
      : `Your place${data.queueCohort ? ` in the ${data.queueCohort}` : ' in the delivery queue'} is reserved. Nothing further is due now. ${data.confirmationStatus === 'sent' ? 'We’ve emailed your receipt. Open My Tekoto to check your van dimensions.' : 'Save your reference. If your confirmation email does not arrive, contact info@tekoto.com; do not pay again.'}`;
    if(data.reservationOfferVersion){
      const first=data.paymentSchedule?.find(s=>s.id==='order');
      const due=first?.dueAt?new Date(first.dueAt).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'}):'';
      message.textContent=`Your Tekoto is reserved. Estimated delivery: ${data.deliveryWindow?.month||'shown in My Tekoto'}. Your next payment is £1,500 by ${due}, within 3 days of this reservation. Open My Tekoto to review the product terms and pay. ${data.confirmationStatus==='sent'?'We’ve emailed your receipt and payment dates.':'Save your reference and contact info@tekoto.com if your receipt does not arrive.'}`;
    }
    if (!data.sandbox) {
      const back=document.getElementById('payment-return');if(back)back.hidden=true;
      const account = document.createElement('p');
      const link = document.createElement('a');
      link.href = Number.isSafeInteger(Number(data.queueNumber))&&Number(data.queueNumber)>=13?'/my-tekoto?queue='+Number(data.queueNumber):'/my-tekoto'; link.textContent = 'Open My Tekoto';link.className='order-cta';
      account.appendChild(link); message.insertAdjacentElement('afterend', account);
    }
  } catch (error) {
    title.textContent = 'Queue place not issued';
    message.textContent = error.message + '. If money was taken, contact info@tekoto.com with your payment email and do not pay again.';
  }
})();

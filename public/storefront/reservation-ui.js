'use strict';
(function(){
 const R=TekotoReservation,form=$('#reservation-form'),status=$('#reservation-status'),button=$('#reservation-pay');let busy=false,checkoutId=null,selectedPlan=null;
 function requiredChecksAccepted(){return [...form.querySelectorAll('input[type="checkbox"][required]')].every(input=>input.checked)}
 function updatePayButton(){button.disabled=busy||!selectedPlan||!requiredChecksAccepted()}
 try{const previous=sessionStorage.getItem('tekoto-reservation-plan');if(previous&&R.offer(previous).available)selectedPlan=previous}catch{}
 function render(){
  const offer=R.offer('batch'),promo=offer.total===799500;
  document.querySelector('.hero-price strong').textContent=R.money(offer.total);
  document.querySelector('.hero-price strong').setAttribute('aria-label','System price '+R.money(offer.total));
  document.querySelector('.original-price').hidden=!promo;
  document.querySelector('.price-saving').textContent=promo?'Save £2,000 · ends 31 January 2027':'';
  document.querySelector('.promotion').textContent=promo?'Save £2,000 · offer ends 31 January 2027 · reserve for a refundable £99':'Tekoto removable camper system';
  const batchCard=document.querySelector('[data-reservation-plan="batch"]');
  batchCard.querySelector('.offer-price').textContent=R.money(offer.total)+' including VAT';
  batchCard.querySelector('.offer-saving').textContent=promo?'SAVE £2,000 · BLACK FRIDAY':'STANDARD PRICE';
  batchCard.querySelector('.offer-select').textContent=promo?'Choose £2,000 saving':'Choose 90-day delivery';
  const records=read().records;
  const active=[...records].reverse().find(r=>r.source==='reservation'&&r.payment&&!r.refunded&&r.vehicleId===row()?.id&&r.decisionSnapshot?.years===row()?.years&&(!r.registration||r.registration.registration===state.registration?.registration));
  if(active)selectedPlan=active.plan||'batch';
  for(const card of document.querySelectorAll('[data-reservation-plan]')){const selected=card.dataset.reservationPlan===selectedPlan;card.setAttribute('aria-pressed',String(selected));card.classList.toggle('selected',selected)}
  $('#reservation-selected').hidden=!selectedPlan;
  document.querySelector('.reservation-details-layout').hidden=false;
  if(selectedPlan){
   const chosen=R.offer(selectedPlan),estimate=active?.deliveryWindow||R.delivery(Date.now(),selectedPlan);
   $('#reservation-delivery-month').textContent=selectedPlan==='stock'?new Date(estimate.date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'}):estimate.month;
   button.hidden=!!active;
   if(active)status.textContent='Your £99 payment is confirmed. Your delivery estimate is saved.';
   const stages=$('#reservation-payment-stages');stages.replaceChildren();
   for(const stage of (active?.paymentSchedule||R.schedule(selectedPlan))){const li=document.createElement('li'),price=document.createElement('strong'),when=document.createElement('span');price.textContent=(stage.percent?stage.percent+'% · ':'')+R.money(stage.amount);when.textContent=stage.dueAt?'Due '+new Date(stage.dueAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/London'}):stage.dueDays?'By day '+stage.dueDays+(stage.id==='handover'?' · before delivery':''):'Reserve today';li.append(price,when);stages.append(li)}
   $('#reservation-payment-heading').textContent=selectedPlan==='stock'?'Your 15-day payments':'Your 90-day payments';
   $('#reservation-payment-note').textContent=selectedPlan==='stock'?'£99 is included in your £9,995 price. Balance due before delivery.':'All days start from your £99 reservation payment. Your £99 comes off the first 20%. Pay on time to keep your delivery window.';
   $('#reservation-terms-copy').textContent=R.terms(selectedPlan);
  }
  const existing=[...records].reverse().find(r=>!r.contactStopped);
  if(existing&&!form.elements.email.value){form.elements.name.value=existing.name||'';form.elements.email.value=existing.email||'';form.elements.emailConfirm.value=existing.email||'';TekotoPhone.fill(existing.phone||'');}
  updatePayButton();
 }
 for(const card of document.querySelectorAll('[data-reservation-plan]'))card.addEventListener('click',()=>{
  if(card.disabled||!R.offer(card.dataset.reservationPlan).available)return;
  if(selectedPlan!==card.dataset.reservationPlan){selectedPlan=card.dataset.reservationPlan;window.TekoToTracking?.event('add_to_cart',{currency:'GBP',value:99,content_name:'Tekoto reservation · '+selectedPlan,content_type:'product',content_ids:['tekoto-reservation-'+selectedPlan]});try{sessionStorage.setItem('tekoto-reservation-plan',selectedPlan)}catch{}checkoutId=null;for(const input of form.querySelectorAll('input[type="checkbox"][required]'))input.checked=false;status.textContent='';}
  render();
  requestAnimationFrame(()=>{$('#reservation-payment-box').focus({preventScroll:true});$('#reservation-payment-box').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})});
 });
 window.addEventListener('tekoto:reservation-page',render);render();
 async function refreshPayment(){
  let pending;try{pending=JSON.parse(sessionStorage.getItem('tekoto-reservation-checkout')||'null')}catch{return}if(!pending)return;
  try{const response=await fetch('/api/reservation/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({attempt:pending.attempt,provider:pending.provider})});const data=await response.json();if(data.pending||data.verified!==true)return;
   const db=read(),record=db.records.find(r=>r.id===pending.recordId);if(!record||data.plan!==(record.plan||'batch'))return;
   R.paid(record,{verified:true,amount:data.amount,currency:data.currency,reference:data.reference,provider:pending.provider,paidAt:data.paidAt});save(db);sessionStorage.removeItem('tekoto-reservation-checkout');
   status.textContent='Your £99 payment is confirmed. Estimated delivery: '+record.deliveryWindow.month+'. Your saved window depends on later payments arriving on time.';button.hidden=true;$('#reservation-delivery-month').textContent=record.deliveryWindow.month;
  }catch{}
 }
 window.addEventListener('focus',refreshPayment);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPayment()});refreshPayment();
 $('#reservation-terms-open').addEventListener('click',()=>$('#reservation-terms-dialog').showModal());
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy)return;if(!selectedPlan){status.textContent='Choose a delivery option first.';return;}
  if(!requiredChecksAccepted()){updatePayButton();form.reportValidity();return;}
  if(form.elements.email.value.trim()!==form.elements.emailConfirm.value.trim()){form.elements.emailConfirm.setCustomValidity('Enter the same email address in both fields.');form.elements.emailConfirm.reportValidity();return}
  if(row()?.verdict!=='Fits'){status.textContent='Confirm that your van fits before reserving.';return}
  const data=new FormData(form);let phone;
  try{phone=TekotoPhone.read()}catch(error){status.textContent=error.message;form.elements.phone.setCustomValidity(error.message);form.elements.phone.reportValidity();return}
  busy=true;button.disabled=true;status.textContent='Preparing your secure £99 checkout…';
  try{
   const record=R.create({plan:selectedPlan,id:checkoutId||(checkoutId='TEKOTO-'+crypto.randomUUID()),name:String(data.get('name')),email:String(data.get('email')).trim(),phone,row:row(),registration:state.registration,reference:VAN_FIT_REFERENCE,postcode:String(data.get('postcode')||''),termsAccepted:data.get('terms')==='on',marketing:data.get('marketing')==='on'});
   if(record.marketing)R.prepare(record,'verify');
   const db=read();if(!db.records.some(r=>r.id===record.id))db.records.push(record);if(!save(db))throw Error('We could not save your reservation details. Please try again.');
   const measurement=await window.TekoToTracking?.measurementContext?.();
   const privacy=window.TekoToPrivacy?.get?.();
   const response=await fetch('/api/reservation/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({extrasInterest:[...document.querySelectorAll('.checkout-extras input[name="checkout-extra"]:checked')].map(i=>i.value),id:record.id,name:record.name,email:record.email,emailConfirm:String(data.get('emailConfirm')).trim(),phone,provider:data.get('provider'),termsAccepted:true,termsVersion:R.VERSION,plan:record.plan,van:record.decisionSnapshot,registration:record.registration,reference:VAN_FIT_REFERENCE,postcode:record.postcode,productEmailConsent:record.marketing,analyticsConsent:window.TekoToTracking?.hasAnalyticsConsent?.()===true,googleMeasurement:measurement,openaiAdsConsent:privacy?.openaiAds===true,marketingConsent:['tekoto.com','www.tekoto.com'].includes(location.hostname)&&window.TekoToTracking?.hasMarketingConsent()===true})});
   const result=await response.json();if(!response.ok)throw Error(result.error||result.message||'Reservations are temporarily unavailable. Your card has not been charged.');
   const url=new URL(result.url);if(!['checkout.stripe.com','www.paypal.com','www.sandbox.paypal.com'].includes(url.hostname)||url.protocol!=='https:')throw Error('Secure checkout could not be confirmed. No payment was recorded.');
   const current=read(),saved=current.records.find(r=>r.id===record.id);saved.stage='Secure checkout opened';saved.checkoutAttempt=result.attempt;saved.nextAction='Complete £99 provider payment';save(current);
   sessionStorage.setItem('tekoto-reservation-checkout',JSON.stringify({recordId:record.id,attempt:result.attempt,provider:data.get('provider')}));
   window.TekoToTracking?.event('begin_checkout',{currency:'GBP',value:99,payment_type:data.get('provider')});window.TekoToTracking?.adsEvent('checkout_started');
   location.href=url.href;
  }catch(error){status.textContent=error.message||'Secure checkout is unavailable. No payment was recorded.';const db=read(),r=db.records.find(r=>r.id===checkoutId);if(r?.source==='reservation'&&!r.payment){r.stage='Reservation checkout unavailable';r.nextAction='Retry secure checkout';save(db)}status.focus({preventScroll:true});status.scrollIntoView({block:'nearest',behavior:'smooth'});}
  finally{busy=false;updatePayButton()}
 });
 form.addEventListener('input',()=>{checkoutId=null;updatePayButton()});
 form.addEventListener('change',updatePayButton);
 form.addEventListener('reset',()=>requestAnimationFrame(updatePayButton));
 window.addEventListener('pageshow',updatePayButton);
 for(const field of ['email','emailConfirm'])form.elements[field].addEventListener('input',()=>form.elements.emailConfirm.setCustomValidity(''));
})();

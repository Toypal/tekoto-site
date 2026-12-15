/* A/B messaging only: both variants receive the same automatic checkout offer. */
const explicitCampaign=new URLSearchParams(location.search).get('offer');
const campaignVariant=['A','B'].includes(explicitCampaign)?explicitCampaign:(sessionStorage.getItem('tekoto-campaign-variant')||'A');
sessionStorage.setItem('tekoto-campaign-variant',campaignVariant==='B'?'B':'A');
let combinedCheckoutBusy=false,combinedProviderReady={stripe:false,paypal:false},contactCompleteTracked=false;
const campaignEvent=(name,params={})=>window.TekoToTracking?.event(name,{...params,campaign_variant:campaignVariant,experiment_id:'spring-message-v1'});
const newGreyWater='30 L fresh-water tank and 40 L grey-water tank with an integrated drain valve and discharge hose';
INCLUDED_KITCHEN[2]=newGreyWater;
SYSTEM_INCLUDED.splice(0,SYSTEM_INCLUDED.length,...INCLUDED_LIVING,...INCLUDED_KITCHEN);

const stockQueue=()=>state.queuePlan==='stock';
const hasQueue=()=>state.queuePlan==='stock'||state.queuePlan==='batch';
function queueChoices(){return `<fieldset class="queue-choice"><legend>Choose your queue</legend><label><input type="radio" name="queuePlan" value="batch" ${state.queuePlan==='batch'?'checked':''}><span><strong>Production batch</strong><small data-batch-label>${batchLabel()}</small></span></label><label><input type="radio" name="queuePlan" value="stock" ${stockQueue()?'checked':''}><span><strong>UK ready stock</strong><small>£9,995 · currently out of stock. Wait for an availability email.</small></span></label></fieldset>`;}
function batchLabel(){return februaryOffer?money(februaryOffer.systemPricePence)+' · save '+money(februaryOffer.discountPence)+' by paying in stages.':'Pay in stages · '+money(M.calculate(state).base)+' including VAT.';}
document.addEventListener('change',e=>{
 if(e.target.name!=='queuePlan'||location.hash!=='#configure'||combinedCheckoutBusy)return;
 state.queuePlan=e.target.value==='stock'?'stock':'batch';checkoutAcknowledged=false;
 const ack=document.querySelector('#queue-ack');if(ack)ack.checked=false;
 sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);save();refreshCombinedTotals();
});
function productPreview(){return `<details class="fit-product"><summary>See the full product view and what’s included</summary>${appearanceSamplePhotos()}${includedIntro()}${modulePhotos()}<button type="button" class="text-button" data-email-catalogue>Email me the photo catalogue</button></details>`;}
function batchPriceCopy(){
 if(!februaryOffer)return 'Your batch price is confirmed in your written offer.';
 const {systemPricePence:price,discountPence:saving}=februaryOffer;
 const future=price+saving,percent=saving*100/future;
 return `Batch price: ${money(price)} including VAT. That’s ${money(saving)}${saving===200000&&future===999500?' (about '+Math.round(percent)+'%)':''} less than our UK ready-stock price of ${money(future)} including VAT.`;
}
const batchReason='Staged payments during production and import make the batch price possible.';
home=function(){return `<section class="hero hero-fullscreen"><div class="hero-image product-hero hero-video"><video data-src="/videos/system-installation.mp4?v=fullframe-20261019" hidden muted loop playsinline preload="none" aria-label="Tekoto system installation demonstration"></video></div><div class="hero-copy"><span class="eyebrow">REMOVABLE CAMPER INTERIOR</span><h1>Turn your van into a camper in minutes.</h1><p>Two removable modules give your van a bed, kitchen and living space. Start with a free fit check.</p><p class="small">${februaryOffer?'Production batch '+money(februaryOffer.systemPricePence)+' · UK ready-stock price £9,995 (currently out of stock).':'Choose a production batch or join the UK ready-stock waiting list.'} Reserve later for a refundable £99.</p><a class="button" href="#compatibility">Check if it fits my van</a></div></section>`;};
februaryOfferNotice=function(){return februaryOffer?`<div class="notice good"><strong>${batchPriceCopy()}</strong><p>${batchReason}</p></div>`:'';};
const stockWait='Currently out of stock. Your £99 reserves a queue place, not a unit or a delivery date.';
const stockPayment='If you accept a later £9,995 offer, you pay one balance of £9,896 after the £99 credit.';
const queueTermsBeforeThreeDayOffer=terms;
terms=function(){return queueTermsBeforeThreeDayOffer().replace('<h2>Production queue · £99 place</h2>','<h2>UK ready-stock queue · £99 place</h2><p>'+stockWait+' '+stockPayment+' You can request a full refund before ordering. <a href="/queue-terms?plan=stock">Full ready-stock queue terms</a>.</p><h2>Production queue · £99 place</h2>').replace('You have 10 days to accept and pay 45%.','For new queue places, the written offer will give you 3 calendar days to accept and pay 45%. Existing customers keep the terms agreed when they joined.')+`<section class="panel legal-copy"><h2>Cancellation and returns</h2><p>Your £99 queue place is fully refundable on request, with no reason needed, before accepting a product order. Cancelling ends your queue place. We normally process refunds within 3–7 working days, subject to statutory deadlines.</p><p><a href="/returns">Read cancellation, returns and refunds</a>. The <a href="/my-tekoto?section=returns#cancellation-form">cancellation form is in My Tekoto</a> and can also be <a href="/cancellation">opened without signing in</a>. You may simply email a clear cancellation request instead.</p><p>For a later standard product order, statutory cancellation rights apply. We do not currently offer return collection. You arrange change-of-mind return transport; the required return-cost information will be provided before any binding product order. Previously agreed customer terms are preserved.</p></section>`;};
const campaignLineItems=lineItems;
lineItems=function(c,finish){return campaignLineItems(c,finish).replace('Production batch discount','Batch discount');};
const campaignIncludedIntro=includedIntro;
includedIntro=function(){return campaignIncludedIntro().replace(/^[\s\S]*?(<section class="setup-included)/,'$1').replace(/<p>The [\s\S]*?equipment listed below\.<\/p>/,'<p>Your later product order includes the two modules and equipment below.</p>');};
// The price and timing appear once, with the selected plan, not in a second checkout sidebar.
function laterOrderDetails(){
 if(!hasQueue())return '';
 if(stockQueue())return `<p>We’ll offer a UK unit only when a handover slot within two weeks is available. The two weeks do not start today. ${stockPayment}</p>`;
 const c=M.calculate(state),first=Math.round(c.total*.45),second=Math.round(c.total*.45),last=c.total-first-second;
 return `<p>Estimated UK port arrival: about 90 days from production start, not from reservation. Shipping and customs can affect handover.</p><ul class="plan-stages"><li><strong>First 45%:</strong> ${money(first-9900)} after your £99 credit, within 3 calendar days if you accept the written offer.</li><li><strong>Second 45%:</strong> ${money(second)} after inspection.</li><li><strong>Final 10%:</strong> ${money(last)} after shipment and UK customs clearance, before handover.</li></ul>`;
}
function fulfilment(){return `<fieldset class="setup-delivery reservation-delivery"><legend>Collection or delivery?</legend><div class="delivery-options"><label class="delivery-option"><input type="radio" name="method" value="collection" ${state.delivery.confirmed&&state.delivery.method==='collection'?'checked':''}><span>Free collection by appointment<small>Felixstowe or Southampton. We send the address with your appointment.</small></span></label><label class="delivery-option"><input type="radio" name="method" value="delivery" ${state.delivery.confirmed&&state.delivery.method==='delivery'?'checked':''}><span>Request a home delivery quote<small id="haulage-info">${haulageCopy()}</small></span></label></div></fieldset>`;}
function haulageCopy(){return stockQueue()?'Quoted separately by postcode once a UK unit is offered.':state.queuePlan==='batch'?'Quoted separately by postcode after the final 10% payment.':'Optional, priced separately by postcode.';}
function combinedReview(){if(!hasQueue())return '<p class="small">Choose a queue above to see its terms and reserve.</p>';
 const plan=stockQueue()?'UK ready-stock':'production batch',query=stockQueue()?'?plan=stock':'';
 return `<div id="queue-payment"><h2>Pay £99 to reserve</h2><p>Refundable until you accept a product order. The £99 is credited if you buy; nothing further is charged automatically.</p><label class="check queue-terms-check"><input id="queue-ack" type="checkbox"><span>I accept the <a href="/queue-terms${query}" target="_blank" rel="noopener noreferrer">${plan} queue terms</a> and have read the <a href="/order-agreement${query}" target="_blank" rel="noopener noreferrer">product agreement and freight terms</a> and <a href="/privacy" target="_blank" rel="noopener noreferrer">privacy notice</a>.</span></label><p id="checkout-state" class="small" role="status">Checking payment options…</p><div class="actions payment-provider-actions"><button class="button" data-provider="stripe" type="button" disabled>Pay £99 by card</button><button class="button secondary" data-provider="paypal" type="button" disabled>Pay £99 with PayPal</button></div></div>`;
}
configure=function(){
 if(!window.TekotoVehicleFit.confirmedVehicle(state.van||{}))return empty('Check your van first.','Choose your version and confirm its fit before reserving.','compatibility','Check my van');
 step='verify';stepReach=Math.max(stepReach,4);
 const contacts=verificationPanel().replace(/<h2>[\s\S]*?<\/p>/,'<h2>Your contact details</h2><p>We’ll email your receipt and written offer here.</p>').replace(/<p class="small">UK \(\+44\)[\s\S]*?<\/p>/,'<p class="small">We use your mobile number for order updates.</p>').replace(/<div class="actions end">[\s\S]*$/,'');
 const finish=setupStage().split('<div class="setup-delivery">')[0].replace('<h2>Choose your cabinet finish.</h2><p>This is a visual preference; physical samples and availability are confirmed before the order.</p>','<h2>Cabinet finish preference</h2>').replaceAll('<small>Subject to confirmation</small>','')+'</section>';
 return `<div class="reservation-flow">${title('RESERVATION','Choose how to reserve','Both queues cost £99 today. Decide whether to buy after your written offer.')}<p class="reservation-van">${esc([state.van.make,state.van.model,state.van.modelYear,state.van.body].filter(Boolean).join(' '))} · ${state.van.fitStatus==='fits'?'It fits':'Fits on paper · measurements confirmed by you'} · <a href="#compatibility">Edit van</a></p><section class="panel">${queueChoices()}<div id="plan-detail" aria-live="polite">${laterOrderDetails()}</div>${finish}${fulfilment()}</section><section class="panel combined-contact">${contacts}</section><section class="panel combined-review">${combinedReview()}</section></div>`;
};
function refreshCombinedTotals(){
 const label=document.querySelector('[data-batch-label]');if(label)label.textContent=batchLabel();
 const info=document.querySelector('#haulage-info');if(info)info.textContent=haulageCopy();
 const details=document.querySelector('#plan-detail');if(details)details.innerHTML=laterOrderDetails();
 const target=document.querySelector('.combined-review');if(!target)return;
 const ack=document.querySelector('#queue-ack')?.checked;target.innerHTML=combinedReview();const input=document.querySelector('#queue-ack');if(input)input.checked=!!ack;
 for(const provider of ['stripe','paypal']){const button=document.querySelector(`[data-provider="${provider}"]`);if(button)button.disabled=!combinedProviderReady[provider]||combinedCheckoutBusy;}
 const status=document.querySelector('#checkout-state');if(status)status.textContent=combinedProviderReady.stripe||combinedProviderReady.paypal?'': 'Payment is temporarily unavailable.';
 refreshQueueMobileBar();
}
function refreshQueueMobileBar(){document.querySelector('#mobile-total')?.remove();}
window.TekoToCombined={refreshTotals:refreshCombinedTotals};
const campaignRenderBefore=render;let campaignLastPage='';
render=function(){
 if(window.TekotoJourneyBooting)return;
 if(location.hash==='#photo-catalogue'){history.replaceState(null,'',location.pathname+location.search+'#compatibility');campaignRenderBefore();const gallery=document.querySelector('.fit-product');if(gallery){gallery.open=true;gallery.scrollIntoView({block:'start'});}return;}
 if(location.hash==='#reservation')history.replaceState(null,'',location.pathname+location.search+(state.van?'#configure':'#compatibility'));
 campaignRenderBefore();
 refreshQueueMobileBar();
 document.querySelectorAll('a[href="#reservation"]').forEach(a=>a.setAttribute('href',state.van?'#configure':'#compatibility'));
 if(location.hash==='#configure'&&state.van){
  document.querySelectorAll('[data-action="to-contact"],[data-action="next-payment"],[data-action="edit-contact"]').forEach(n=>n.remove());
  const ack=document.querySelector('#queue-ack');if(ack)ack.checked=!!checkoutAcknowledged;
  fetch('/api/checkout/config').then(r=>r.json()).then(data=>{combinedProviderReady=data;refreshCombinedTotals();}).catch(()=>{});
 }
 const route=location.hash||'#home';if(route!==campaignLastPage){campaignLastPage=route;
  if(route==='#home')campaignEvent('landing_view');
  if(route==='#compatibility')campaignEvent('view_van_check');
  if(route==='#configure'&&state.van){campaignEvent('view_item',{currency:'GBP',value:stockQueue()?9995:M.calculate(state).base/100});window.TekoToTracking?.adsEvent?.('contents_viewed');}
 }
};
document.addEventListener('change',e=>{if(e.target.name==='method'&&e.target.closest('.setup-delivery')){campaignEvent('add_shipping_info',{currency:'GBP',value:99,shipping_tier:e.target.value});refreshCombinedTotals();}});
// Standard finishes have the same price. Keep the live form and scroll intact.
document.addEventListener('click',e=>{
 const button=e.target.closest('.setup-stage [data-finish]');if(!button||location.hash!=='#configure')return;
 e.preventDefault();e.stopImmediatePropagation();if(state.order||combinedCheckoutBusy)return;
 const finish=state.catalogue.finishes.find(f=>f.active&&f.id===button.dataset.finish);if(!finish)return;
 state.finish=finish.id;state.approvedId=null;save();
 document.querySelectorAll('.setup-stage [data-finish]').forEach(b=>{const selected=b.dataset.finish===finish.id;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
 campaignEvent('finish_selected',{finish:finish.id});
},true);
document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-provider]');if(!button||location.hash!=='#configure')return;e.preventDefault();e.stopImmediatePropagation();
 if(!window.TekotoVehicleFit.confirmedVehicle(state.van||{})){goto('compatibility');return;}
 if(combinedCheckoutBusy||!hasQueue())return;
 if(!state.delivery.confirmed){toast('Choose delivery or self-collection.');return;}
 if(!validContact()){campaignEvent('checkout_validation_error',{field_group:'contact'});updateEmailMatch();toast('Please enter your name, matching email addresses and a valid mobile number.');document.querySelector('.combined-contact input:invalid')?.focus();return;}
 if(!document.querySelector('#queue-ack')?.checked){campaignEvent('checkout_validation_error',{field_group:'terms'});toast('Please tick the queue terms before paying.');document.querySelector('#queue-ack')?.focus();return;}
 combinedCheckoutBusy=true;document.querySelectorAll('input[name="queuePlan"]').forEach(r=>r.disabled=true);document.querySelectorAll('[data-provider]').forEach(b=>b.disabled=true);
 const firstName=$('input[name="firstName"]').value.trim(),lastName=$('input[name="lastName"]').value.trim(),email=$('input[name="email"]').value.trim(),emailConfirm=$('input[name="emailConfirm"]').value.trim(),phone=phoneFromFields();
 try{
  const verification=await fetch('/api/verification/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,emailConfirm,phone})});const verified=await verification.json();if(!verification.ok||!verified.matched)throw Error(verified.error||'Please recheck your contact details.');
  state.contact={...state.contact,firstName,lastName,name:`${firstName} ${lastName}`,email:email.toLowerCase(),phone};save();
  if(!contactCompleteTracked){campaignEvent('contact_completed');campaignEvent('add_to_cart',{currency:'GBP',value:stockQueue()?9995:M.calculate(state).base/100});contactCompleteTracked=true;}
  campaignEvent('checkout_start',{payment_type:button.dataset.provider});
  const privacy=window.TekoToPrivacy?.get()||{analytics:window.TekoToTracking?.hasAnalyticsConsent()===true,marketing:window.TekoToTracking?.hasMarketingConsent()===true};
  if(privacy.openaiAds===true)void window.TekoToTracking?.adsMatch?.(email);
  const googleMeasurement=privacy.analytics===true?await window.TekoToTracking?.measurementContext?.():null;
  const response=await fetch('/api/checkout/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:button.dataset.provider,...state.contact,promoCode:stockQueue()?'':launchPromoInput,queueTermsAccepted:true,termsVersion:stockQueue()?'2026-11-24-stock-v1':'2026-11-24-batch-v1',selection:{queuePlan:stockQueue()?'stock':'batch',campaignVariant,experimentId:'spring-message-v1',firstName,lastName,van:state.van,finish:state.finish,selected:[],delivery:state.delivery.method,marketingConsent:privacy.marketing===true,analyticsConsent:privacy.analytics===true,openaiAdsConsent:window.TekoToPrivacy?.get()?.openaiAds===true,googleMeasurement,consentRecordedAt:privacy.at||null,consentVersion:'v2'}})});const data=await response.json();if(!response.ok||!data.url)throw Error(data.error||'Checkout could not start.');
  campaignEvent('begin_checkout',{currency:'GBP',value:99});
  window.TekoToTracking?.adsEvent?.('checkout_started');
  campaignEvent('add_payment_info',{currency:'GBP',value:99,payment_type:button.dataset.provider});
  sessionStorage.setItem(CHECKOUT_DRAFT_KEY,JSON.stringify({savedAt:Date.now(),contact:state.contact,acknowledged:true}));location.href=data.url;
 }catch(error){campaignEvent('checkout_error',{payment_type:button.dataset.provider});toast(error.message);combinedCheckoutBusy=false;document.querySelectorAll('input[name="queuePlan"]').forEach(r=>r.disabled=false);refreshCombinedTotals();}
},true);
// Keep the short journey reversible; never return to the retired contact/payment tabs.
document.addEventListener('click',e=>{if(!e.target.closest('[data-action="flow-back"]')||location.hash!=='#configure')return;e.preventDefault();e.stopImmediatePropagation();goto('compatibility');},true);
fetch('/api/promo?automatic=batch&variant='+campaignVariant).then(r=>r.json()).then(offer=>{februaryOffer=offer.valid?offer:null;launchPromoInput=offer.valid?offer.code:'';if(location.hash==='#configure')refreshCombinedTotals();else if(!location.hash||location.hash==='#home'||location.hash==='#compatibility')render();}).catch(()=>{});
let contactStarted=false;
document.addEventListener('input',e=>{if(!contactStarted&&e.target.closest('.combined-contact')){contactStarted=true;campaignEvent('contact_started');}});
document.addEventListener('click',e=>{if(e.target.closest('a[href="#compatibility"]'))campaignEvent('cta_click',{cta:'check_van'});if(e.target.closest('[data-action="view-catalogue"]'))campaignEvent('gallery_view');});
window.addEventListener('tekoto:journey-ready',()=>render());
render();

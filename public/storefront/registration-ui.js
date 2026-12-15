'use strict';
(function(){
 const form=$('#registration-form'),input=$('#registration-number'),status=$('#registration-status'),found=$('#registration-found'),submit=$('#registration-submit'),manual=$('#manual-van-details');
 let pending=null,requestId=0,controller=null;
 function revealLookupResult(target,id){
  if(!matchMedia('(max-width:780px)').matches)return;
  requestAnimationFrame(()=>{
   if(id!==requestId||state.page!==1||target.hidden)return;
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
 }
 function resetIdentity(){
  $('#identified-van').hidden=true;$('#van-model-field').hidden=false;$('#van-year-field').hidden=false;
  $('#van-model').disabled=false;input.readOnly=false;submit.hidden=false;
  $('#unlisted-model-fields').hidden=$('#van-model').value!=='unlisted';$('#van-details-heading').textContent='Choose my van instead';
 }
 function clearSelection(){state.registration=null;$('#van-model').value='';modelChanged();resetIdentity()}
 function cancel(){requestId++;controller?.abort();controller=null;pending=null;found.hidden=true;status.textContent='';submit.disabled=false;submit.textContent='Find my van';clearSelection()}
 input.addEventListener('input',cancel);
 $('#registration-change').addEventListener('click',()=>{cancel();input.focus()});
 if(location.protocol==='file:'){
  // A saved HTML file cannot authenticate with government APIs. Its primary action
  // opens the connected checker rather than presenting a non-working lookup form.
  form.hidden=true;$('#registration-local').hidden=false;manual.open=true;
  $('#primary-cta').href='http://127.0.0.1:8765/#van';
  $('.module-fit-cta').href=$('#primary-cta').href;
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();const registration=TekotoRegistration.normalizeRegistration(input.value);
  if(!TekotoRegistration.validRegistration(registration)){status.textContent='Enter a valid UK registration number.';return}
  cancel();const id=requestId;
  if(matchMedia('(max-width:780px)').matches)input.blur();
  if(location.protocol==='file:'){status.textContent='Open the connected version to look up your registration, or choose your van below.';$('#registration-local').hidden=false;manual.open=true;return}
  controller=new AbortController();submit.disabled=true;submit.textContent='Finding your van…';status.textContent='Checking your vehicle records…';
  const timer=setTimeout(()=>controller?.abort(),35000);
  try{
   const response=await fetch('/api/vehicle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({registration}),signal:controller.signal});
   const data=await response.json();if(id!==requestId)return;
   if(!response.ok){status.textContent=data.message||'We couldn’t complete that check. Choose your van below.';manual.open=true;revealLookupResult(status,id);return}
   pending=data.vehicle;$('#registration-summary').textContent=[pending.registration,[pending.make,pending.model].filter(Boolean).join(' '),[pending.year,pending.colour].filter(Boolean).join(' · ')].filter(Boolean).join('\n');found.hidden=false;status.textContent='Check that these details match your van.';
   revealLookupResult(found,id);
  }catch{if(id===requestId){status.textContent='Registration lookup is unavailable. You can choose your van below.';manual.open=true;revealLookupResult(status,id)}}
  finally{clearTimeout(timer);if(id===requestId){submit.disabled=false;submit.textContent='Find my van';controller=null}}
 });
 function lockIdentity(vehicle){
  const knownModel=!!(vehicle.make&&vehicle.model),knownYear=!!$('#van-year').value&&$('#van-year').value!=='other';
  for(const field of ['make','model','year','colour']){
   $('#identified-'+field).textContent=vehicle[field]||'';
   $('#identified-'+field+'-field').hidden=!vehicle[field];
  }
  $('#identified-van').hidden=false;$('#van-model-field').hidden=knownModel;
  $('#van-year-field').hidden=knownYear||$('#van-year').disabled;
  $('#van-model').disabled=knownModel;if(knownYear)$('#van-year').disabled=true;
  input.readOnly=true;submit.hidden=true;
  if(knownModel)$('#unlisted-model-fields').hidden=true;
  $('#van-details-heading').textContent='Complete your fit check';
  found.hidden=true;manual.open=true;status.textContent='Vehicle details confirmed. '+(state.selection?'Your fit result is below.':'Complete the remaining van details below for your fit result.');
  const nextField=['van-model-field','van-year-field','variant-fields','measurement-fields'].map(id=>$('#'+id)).find(field=>!field.hidden&&!field.querySelector('input,select')?.disabled);
  revealLookupResult(state.selection?$('#fit-outcome'):(nextField||$('#fit-outcome')),requestId);
 }
 $('#registration-confirm').addEventListener('click',()=>{
  if(!pending)return;
  const vehicle=pending,suggestion=TekotoRegistration.suggest(vehicle,VANS);
  $('#van-model').value=suggestion.modelKey||'unlisted';modelChanged();
  if(suggestion.modelKey){
   const year=$('#van-year');if(suggestion.year)year.value=[...year.options].some(o=>o.value===String(suggestion.year))?String(suggestion.year):'other';
  }else $('#unlisted-model').value=[vehicle.make,vehicle.model].filter(Boolean).join(' ');
  state.registration={...vehicle,confirmedAt:new Date().toISOString()};renderFit();
  if(suggestion.variantId&&[...$('#van-version').options].some(o=>o.value===suggestion.variantId)){$('#van-version').value=suggestion.variantId;renderFit()}
  lockIdentity(vehicle);
 });
 $('#van-version').addEventListener('change',()=>{
  if(!$('#van-version').value)return;
  // The fit renderer runs first; show measurements when still needed, otherwise
  // bring the decision and its Continue action into view together.
  revealLookupResult($('#measurement-fields').hidden?$('#fit-outcome'):$('#measurement-fields'),requestId);
 });
 $('#change-van-details').addEventListener('click',()=>{cancel();manual.open=false;input.focus();status.textContent='Enter the registration of the van you want to check.'});
 // A customer correction takes precedence over the record returned by the services.
 for(const id of ['van-model','van-year','unlisted-model'])$('#'+id).addEventListener('change',()=>{if(state.registration){state.registration=null;resetIdentity();renderFit();status.textContent='Using your corrected vehicle details.'}});
 if(state.registration&&state.selection){input.value=state.registration.registration;lockIdentity(state.registration)}
})();

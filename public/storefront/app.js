'use strict';
const J=TekotoJourney,KEY='tekoto-three-step-v1',$=s=>document.querySelector(s);let state={page:0,vanId:'',lastRequestId:null,selection:null,registration:null};
function read(){try{return JSON.parse(localStorage.getItem(KEY))||{records:[],events:[]}}catch{return {records:[],events:[]}}}
function save(data){try{localStorage.setItem(KEY,JSON.stringify(data));return true}catch{return false}}
const row=()=>state.selection;
const FIT_SESSION='tekoto-confirmed-fit-v1';
function rememberFit(input,result){
 try{if(result.status==='fits')sessionStorage.setItem(FIT_SESSION,JSON.stringify({reference:VAN_FIT_REFERENCE.sha256,input,registration:state.registration,rowId:result.row.id}));else sessionStorage.removeItem(FIT_SESSION)}catch{}
}
function restoreFit(){
 let saved;try{saved=JSON.parse(sessionStorage.getItem(FIT_SESSION)||'null')}catch{return}
 if(!saved||saved.reference!==VAN_FIT_REFERENCE.sha256)return;
 const check=TekotoVanFit.evaluate(saved.input,VANS);if(check.status!=='fits'||check.row.id!==saved.rowId)return;
 const key=saved.input.unlisted?'unlisted':saved.input.make+'|'+saved.input.model;
 if(![...$('#van-model').options].some(o=>o.value===key))return;
 $('#van-model').value=key;modelChanged();
 if(saved.input.unlisted)$('#unlisted-model').value=saved.input.model||'';
 else $('#van-year').value=saved.input.otherYear?'other':String(saved.input.year);
 state.registration=saved.registration||null;renderFit();
 if(saved.input.variantId&&[...$('#van-version').options].some(o=>o.value===saved.input.variantId))$('#van-version').value=saved.input.variantId;
 renderFit();
 if(saved.input.measurements)for(const [id,key]of Object.entries({height:'doorHeight',width:'doorWidth',arches:'archGap',length:'loadLength'}))if(saved.input.measurements[key])$('#measure-'+id).value=saved.input.measurements[key];
 renderFit();
}
function showPage(){const hash=location.hash;let step=(hash==='#van'||(!hash&&location.pathname==='/van-fit'))?1:(hash==='#reserve'||hash==='#waiting-list')?2:hash==='#thanks'?3:0;if(step===3&&!state.lastRequestId){location.hash='home';return}state.page=step;document.querySelectorAll('[data-page]').forEach(p=>p.hidden=Number(p.dataset.page)!==step);const progressStep=Math.min(step,2);document.querySelectorAll('[data-progress]').forEach(li=>{const v=Number(li.dataset.progress);if(v===progressStep)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');li.classList.toggle('done',v<progressStep)});$('.progress-track').setAttribute('aria-valuenow',String(progressStep+1));$('#progress-fill').style.width=((progressStep+1)/3*100)+'%';if(step===2){const r=row();$('#selected-van').textContent=r?[r.make,r.model,r.years,r.variant].join(' · '):'';}if(step===2)window.dispatchEvent(new Event('tekoto:reservation-page'));window.TekoToTracking?.page();
 const walkthrough=$('#walkthrough');
 if(hash==='#walkthrough'){
   walkthrough.scrollIntoView({block:'start',behavior:'instant'});
   walkthrough.focus({preventScroll:true});
 }else{
   window.scrollTo({top:0,behavior:'instant'});
   $('#main').focus({preventScroll:true});
 }
}
window.addEventListener('hashchange',showPage);
const modelKeys=[...new Set(VANS.map(v=>v.make+'|'+v.model))];
modelKeys.forEach(k=>$('#van-model').add(new Option(k.replace('|',' '),k)));$('#van-model').add(new Option('My van is not listed','unlisted'));
function modelChanged(){state.vanId='';state.selection=null;$('#van-version').replaceChildren(new Option('Choose your version',''));$('#van-year').replaceChildren(new Option('Choose the build year',''));const key=$('#van-model').value;const unlisted=key==='unlisted';$('#van-year').disabled=!key||unlisted;$('#van-year').required=!!key&&!unlisted;$('#unlisted-model-fields').hidden=!unlisted;$('#unlisted-model').disabled=!unlisted;$('#unlisted-model').required=unlisted;const [make,model]=key.split('|');const relevant=VANS.filter(r=>r.make===make&&r.model===model);if(relevant.length){const first=Math.min(...relevant.map(r=>r.yearFrom)),last=Math.max(...relevant.map(r=>r.yearTo));for(let y=last;y>=first;y--)$('#van-year').add(new Option(String(y),String(y)));$('#van-year').add(new Option('Other build year','other'));}for(const id of ['height','width','arches','length'])$('#measure-'+id).value='';renderFit();}
function measurements(){const keys={height:'doorHeight',width:'doorWidth',arches:'archGap',length:'loadLength'};const values={};for(const [id,key]of Object.entries(keys)){const field=$('#measure-'+id);if(!field.disabled&&field.value!=='')values[key]=Number(field.value)}return values;}
function renderFit(){const key=$('#van-model').value,[make,model]=key.split('|'),year=Number($('#van-year').value);let input={make:key==='unlisted'?'':make,model:key==='unlisted'?$('#unlisted-model').value:model,year:$('#van-year').value&&$('#van-year').value!=='other'?year:null,variantId:$('#van-version').value,unlisted:key==='unlisted',otherYear:$('#van-year').value==='other',measurements:measurements()};let r=TekotoVanFit.evaluate(input,VANS);
// Registration records do not establish size unless the precise workbook version is known.
if(state.registration&&!input.variantId&&!input.unlisted&&Number.isInteger(input.year)&&!Object.keys(input.measurements).length){const matches=VANS.filter(v=>v.make===input.make&&v.model===input.model&&input.year>=v.yearFrom&&input.year<=v.yearTo);if(matches.length)r={status:'select_variant',title:'Confirm your van version.',text:'The registration record does not confirm every size and drivetrain detail. Choose your exact version below.',canContinue:false,matches};}
const needVariant=r.status==='select_variant'||(input.variantId&&$('#variant-fields').hidden===false);$('#variant-fields').hidden=!needVariant;$('#van-version').disabled=!needVariant;$('#van-version').required=!!needVariant;
if(r.status==='select_variant'&&$('#van-version').options.length===1)for(const v of r.matches)$('#van-version').add(new Option([v.body,v.drive,v.wheels].filter(Boolean).join(' · '),v.id));
const needsMeasurements=r.status==='measurements'||(Object.keys(input.measurements).length>0);$('#measurement-fields').hidden=!needsMeasurements;for(const id of ['height','width','arches','length']){$('#measure-'+id).disabled=!needsMeasurements;$('#measure-'+id).required=needsMeasurements;}
if(needsMeasurements)r=TekotoVanFit.evaluate({...input,measurements:measurements()},VANS);state.selection=r.row||null;state.vanId=r.row?.id||'';$('#fit-result').replaceChildren();const title=document.createElement('strong');title.textContent=r.status==='fits'?'Congratulations—Tekoto fits your van!':r.title;$('#fit-result').append(title);if(r.text){const p=document.createElement('p');p.textContent=r.text;$('#fit-result').append(p)}$('#fit-result').classList.toggle('no',r.status==='does_not_fit');$('#fit-result').classList.toggle('yes',r.status==='fits');$('#continue-van').disabled=!r.canContinue;rememberFit(input,r);}
$('#van-model').addEventListener('change',modelChanged);$('#van-year').addEventListener('change',()=>{$('#van-version').replaceChildren(new Option('Choose your version',''));for(const id of ['height','width','arches','length'])$('#measure-'+id).value='';renderFit()});$('#van-version').addEventListener('change',()=>{for(const id of ['height','width','arches','length'])$('#measure-'+id).value='';renderFit()});for(const id of ['height','width','arches','length'])$('#measure-'+id).addEventListener('input',renderFit);$('#unlisted-model').addEventListener('input',renderFit);$('#van-form').addEventListener('submit',e=>{e.preventDefault();if(row()&&J.fit(row()).canContinue)location.hash='reserve'});
async function request(form,source){
 const f=new FormData(form),email=String(f.get('email')).trim(),confirmation=String(f.get('emailConfirm')||email).trim();
 if(form.elements.emailConfirm&&email.toLowerCase()!==confirmation.toLowerCase()){form.elements.emailConfirm.setCustomValidity('Enter the same email address in both fields.');form.elements.emailConfirm.reportValidity();return}
 const live=['tekoto.com','www.tekoto.com','tekoto-uk-prototype.toypal.chatgpt.site'].includes(location.hostname);
 const button=form.querySelector('button[type=submit]'),notice=$('#brochure-form-status');if(button.disabled)return;
 button.disabled=true;notice.textContent=live?'Sending your confirmation email…':'';
 try{
 if(live){const response=await fetch('/api/brochure/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:String(f.get('name')),phone:String(f.get('phone')||''),email,emailConfirm:confirmation,consentVersion:'tekoto-brochure-double-opt-in-2026-12-03',vanLabel:row()?[row().make,row().model,row().years,row().variant].filter(Boolean).join(' · '):''})});const result=await response.json();if(!response.ok||result.sent!==true)throw Error(result.message||'We could not send your brochure. Please try again.');window.TekoToTracking?.event('generate_lead',{currency:'GBP',value:0,lead_source:'brochure',event_id:'brochure-'+(result.reference||Date.now())});}
 const db=read(),existing=db.records.find(r=>r.email===email.toLowerCase()&&!r.contactStopped),r=J.signup(existing,{id:'TEKOTO-'+crypto.randomUUID(),name:String(f.get('name')),email,source,reference:VAN_FIT_REFERENCE,row:row(),registration:state.registration,postcode:f.get('postcode')||''},Date.now());r.phone=String(f.get('phone')||'');if(!existing)db.records.push(r);save(db);state.lastRequestId=r.id;
 $('#brochure-dialog').close();$('#confirmation-title').textContent=live?'Check your email.':'Open the website to receive your email.';
 $('#confirmation-next').textContent=live?'Your brochure is on its way. Check your inbox and spam folder in the next few minutes.':'This saved preview cannot send emails. Open tekoto.com and request the brochure there to receive your confirmation.';
 $('#confirmation-copy').textContent='Thank you, '+r.name+'.';$('#confirmation-email').textContent=r.email;location.hash='thanks';
 }catch(error){notice.textContent=error.message||'The email service is temporarily unavailable. Please try again.';}finally{button.disabled=false}
}
for(const id of ['brochure-form']){$('#'+id).addEventListener('submit',e=>{e.preventDefault();request(e.target,'brochure')});if($('#'+id).elements.emailConfirm){$('#'+id).elements.emailConfirm.addEventListener('input',()=>$('#'+id).elements.emailConfirm.setCustomValidity(''));$('#'+id).elements.email.addEventListener('input',()=>$('#'+id).elements.emailConfirm.setCustomValidity(''))}}
document.querySelectorAll('[data-brochure]').forEach(b=>b.addEventListener('click',()=>$('#brochure-dialog').showModal()));
$('#correct-email').addEventListener('click',()=>{location.hash=state.vanId?'reserve':'home';if(!state.vanId)$('#brochure-dialog').showModal()});
document.querySelectorAll('.close').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelectorAll('[data-photo]').forEach(b=>b.addEventListener('click',()=>{$('#large-photo').src=b.dataset.photo;$('#large-photo').alt=b.dataset.alt;$('#large-photo-label').textContent=b.dataset.alt;$('#photo-dialog').showModal()}));$('#privacy-open').addEventListener('click',()=>$('#privacy-dialog').showModal());
restoreFit();
showPage();
const heroLoop = createTekotoLoopPlayer($('#hero-video'), $('.hero-picture'));
const heroPlay = $('#hero-play');
const hcBar=$('#hero-controls'),hcSeek=$('#hc-seek'),hcTime=$('#hc-time'),hcPlay=$('#hc-play');let hcDrag=false;
const hcFmt=t=>{t=Math.max(0,Math.floor(t));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
heroLoop.onUpdate = () => { heroPlay.hidden = heroLoop.playing; if(hcBar){hcBar.classList.toggle('is-paused',!heroLoop.playing);hcPlay.setAttribute('aria-label',heroLoop.playing?'Pause video':'Play video');if(!hcDrag){hcSeek.value=Math.round(heroLoop.time/heroLoop.duration*1000)}hcTime.textContent=hcFmt(heroLoop.time)} };
if(hcBar){hcPlay.addEventListener('click',()=>heroLoop.toggle());hcSeek.addEventListener('input',()=>{hcDrag=true;heroLoop.seek(hcSeek.value/1000*heroLoop.duration);hcTime.textContent=hcFmt(heroLoop.time)});hcSeek.addEventListener('change',()=>{hcDrag=false})}
heroPlay.addEventListener('click', () => heroLoop.toggle());
$('#hero-video').addEventListener('click', () => heroLoop.toggle());

const primary = document.querySelector('#primary-cta');
const primarySlot = primary.parentElement;
const homePage = primary.closest('[data-page]');
const moduleFitLink = document.querySelector('.module-fit-cta');
const walkthroughPlayer = document.querySelector('#walkthrough-player');

function stickyPrimary() {
  const banner = moduleFitLink.getBoundingClientRect();
  const bannerVisible = banner.height > 0 && banner.top >= 0 && banner.bottom <= window.innerHeight;
  const fullscreen = document.fullscreenElement === document.documentElement || walkthroughPlayer.classList.contains('is-expanded');
  const floating = !homePage.hidden && (fullscreen || (primarySlot.getBoundingClientRect().top < 0 && !bannerVisible));
  if (floating === primary.classList.contains('sticky-primary')) return;

  // A fixed child of the first banner still paints underneath the later video.
  // Move the same link outside the banner while it floats.
  const hadFocus = document.activeElement === primary;
  (floating ? homePage : primarySlot).append(primary);
  primary.classList.toggle('sticky-primary', floating);
  if (hadFocus && !homePage.hidden) primary.focus({ preventScroll: true });
}
window.addEventListener('scroll', stickyPrimary, { passive: true });
window.addEventListener('resize', stickyPrimary);
window.addEventListener('hashchange', stickyPrimary);
document.addEventListener('tekoto:walkthrough-fullscreen', stickyPrimary);
stickyPrimary();
// Checkout extras: one option per extra, running total of what was ticked.
(function(){var box=document.querySelector('.checkout-extras');if(!box)return;var total=box.querySelector('.pick-total');
function money(p){return '£'+(p/100).toLocaleString('en-GB',{minimumFractionDigits:p%100?2:0,maximumFractionDigits:2})}
box.addEventListener('change',function(e){var t=e.target;if(!t||t.name!=='checkout-extra')return;
 if(t.checked)box.querySelectorAll('input[name="checkout-extra"][data-group="'+t.dataset.group+'"]').forEach(function(o){if(o!==t)o.checked=false});
 var sum=0,n=0;box.querySelectorAll('input[name="checkout-extra"]:checked').forEach(function(o){sum+=Number(o.dataset.price)||0;n++});
 total.hidden=!n;total.textContent=n?(n+(n===1?' extra':' extras')+' chosen: '+money(sum)+' including VAT. Added to your order when you confirm it; nothing extra today.'):'';});})();
// Room labels: tapping a number highlights its line, and the reverse.
(function(){document.querySelectorAll('.photo-group').forEach(function(g){var pins=g.querySelectorAll('.hot-pin'),rows=g.querySelectorAll('.hot-list li');if(!pins.length)return;
function on(n){pins.forEach(function(p){p.classList.toggle('is-on',p.dataset.hot===n)});rows.forEach(function(r){r.classList.toggle('is-on',r.dataset.hot===n)})}
pins.forEach(function(p){p.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();on(p.dataset.hot)})});
rows.forEach(function(r){r.addEventListener('click',function(){on(r.dataset.hot)})});});})();
// Photos zoom out gently as they scroll into view (prototype effect).
(function(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var els=[].slice.call(document.querySelectorAll('[data-zoom],[data-zoom-box] .photo-open img'));if(!els.length)return;var tick=false;
function run(){tick=false;var H=innerHeight;els.forEach(function(el){var b=(el.closest('[data-zoom-box]')||el.parentElement).getBoundingClientRect();if(b.bottom<0||b.top>H)return;var p=Math.max(0,Math.min(1,(H-b.top)/(H+b.height)));el.style.setProperty('--sc',(1.14-p*0.14).toFixed(3))})}
addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(run)}},{passive:true});addEventListener('resize',run);run();})();
// Big price buttons open the matching dropdown.
document.querySelectorAll('[data-open-drop]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();var sec=document.querySelector('.'+a.dataset.openDrop);var d=sec&&sec.querySelector('details.drop');if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})}})});

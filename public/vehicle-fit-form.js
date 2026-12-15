/* Vehicle selection and customer confirmation on the public fit page. */
const vehicleFit = window.TekotoVehicleFit;
const fitCatalogue = vehicleFit.catalogue;
const fitLabels = {fits:'It fits', paper:'Fits on paper', checkDoor:'Fits on paper at the drawing height', excluded:'This version does not fit', review:'We need one more check'};
const fitHelp = (description = '') => {
 const subject = 'Van fit check' + (description ? ' – ' + description : '');
 return '<a class="text-button" href="mailto:info@tekoto.com?subject='+encodeURIComponent(subject)+'">Ask Tekoto to check my van</a>';
};
function fitChecklist() {
 return '<details class="fit-product"><summary>View the drawing and measurements</summary><ul>'+
  fitCatalogue.checklist.map(item=>'<li>'+esc(item)+'</li>').join('')+
  '</ul><a href="/images/system-dimensions.webp" target="_blank" rel="noopener noreferrer">Open the dimension drawing</a></details>';
}
function fitResult(draft, profile) {
 if (!profile) {
  const unknown = draft.family === 'other' || draft.modelYear === 'unknown' || draft.profileId === 'other' || (draft.family && draft.modelYear && !fitCatalogue.profiles.some(p=>p.family===draft.family && Number(draft.modelYear)>=p.firstYear && Number(draft.modelYear)<=p.lastYear));
  return unknown ? '<div class="notice" role="status"><strong>We can check this van for you.</strong><p>Send the build year, body size and rear-wheel type for a free fit check before reserving.</p>'+fitHelp(draft.family==='other'?'':draft.family)+' </div>'+fitChecklist() : '';
 }
 const checkDoor = profile.result === 'checkDoor';
 const canReserve = vehicleFit.canReserve(profile.result) || checkDoor;
 const context = profile.family+' '+draft.modelYear+' · '+profile.body;
 const detail = profile.result === 'fits' ? 'The published dimensions for this factory body clear the rear opening, wheel arches and full cabinet width.' : profile.check || profile.detail;
 return '<section class="notice '+(canReserve?'good':'')+'" aria-live="polite"><h2>'+fitLabels[profile.result]+'</h2><p>'+esc(detail)+'</p>'+
  (!canReserve || checkDoor ? fitHelp(context) : '')+'</section>'+
  '<details class="fit-product"><summary>See the figures for this van</summary><p>'+esc(profile.detail)+'</p>'+profile.sources.map((url,i)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(i?'Additional reference':'Vehicle reference')+'</a>').join(' · ')+'</details>'+fitChecklist()+
  (checkDoor?'<label class="field">Your clear rear-door height in millimetres<input id="measured-door" type="number" min="'+(fitCatalogue.manualClosedHeightMm+1)+'" step="1" required value="'+esc(draft.measuredRearHeightMm || '')+'"></label><p class="small">Continue only if there is space above 1,750 mm throughout the loading path. If yours is lower, ask us to check the production unit.</p>':'')+
  (canReserve?'<p>By continuing, you confirm your van has the space and payload for these modules. The supplier manual lists 700 kg.</p><div class="actions"><button class="button" type="submit">Continue to £99 reservation</button></div><p class="small">Fully refundable before you accept a product order.</p>':'');
}
function fitOption(value, label, selected) {
 return '<option value="'+esc(value)+'" '+(value===selected?'selected':'')+'>'+esc(label)+'</option>';
}
compatibility=function() {
 const draft = state.fitDraft || state.van || {};
 const profiles = fitCatalogue.profiles.filter(p=>p.family===draft.family && Number(draft.modelYear)>=p.firstYear && Number(draft.modelYear)<=p.lastYear);
 const years = Array.from({length:38},(_,i)=>String(2027-i));
 const variants = profiles.map(p=>fitOption(p.id,p.body,draft.profileId)).join('');
 const modelSelect = '<label class="field">Van model<select id="fit-family" required>'+fitOption('','Choose your van',draft.family)+fitCatalogue.families.map(m=>fitOption(m,m,draft.family)).join('')+
  '<optgroup label="Other documented vans">'+fitCatalogue.additionalFamilies.map(m=>fitOption(m,m,draft.family)).join('')+'</optgroup>'+fitOption('other','Other van / not sure',draft.family)+'</select></label>';
 const yearSelect = draft.family && draft.family!=='other' ? '<label class="field">Build year<select id="fit-year" required>'+fitOption('','Choose build year',draft.modelYear)+years.map(y=>fitOption(y,y,draft.modelYear)).join('')+fitOption('unknown','Other year / not sure',draft.modelYear)+'</select></label>' : '';
 const variantSelect = profiles.length ? '<label class="field" style="grid-column:1/-1">Body, roof and rear wheels<select id="fit-profile" required>'+fitOption('','Choose the version you own',draft.profileId)+variants+fitOption('other','My version is different / not sure',draft.profileId)+'</select></label>' : '';
 const profile=vehicleFit.lookupVanFit(draft);
 return title('VAN FIT','Check your van','Choose your factory panel van to see whether the modules fit.')+'<form id="fit-vehicle-form" class="panel"><div class="form-grid">'+modelSelect+yearSelect+variantSelect+'</div>'+fitResult(draft,profile)+'</form>'+productPreview();
};
document.addEventListener('change',event=>{
 const control=event.target;
 if(!control.closest('#fit-vehicle-form'))return;
 const draft={...(state.fitDraft || state.van || {})};
 if(control.id==='fit-family'){draft.family=control.value;draft.modelYear='';draft.profileId='';}
 else if(control.id==='fit-year'){draft.modelYear=control.value;draft.profileId='';}
 else if(control.id==='fit-profile'){draft.profileId=control.value;}
 else return;
 state.fitDraft={family:draft.family,modelYear:draft.modelYear,profileId:draft.profileId};
 state.van=null;state.compatibility='pending';checkoutAcknowledged=false;sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
 save();render();
 document.getElementById(control.id)?.focus({preventScroll:true});
 const fit=vehicleFit.lookupVanFit(state.fitDraft);
 if(fit)campaignEvent('van_fit_result',{fit_status:fit.result});
});
document.addEventListener('input',event=>{
 if(event.target.id==='measured-door' && state.fitDraft)state.fitDraft.measuredRearHeightMm=event.target.value;
});
document.addEventListener('submit',event=>{
 if(event.target.id!=='fit-vehicle-form')return;
 event.preventDefault();
 const draft=state.fitDraft || state.van || {};
 const door=event.target.querySelector('#measured-door');
 const van=vehicleFit.confirmedVehicle({...draft,measuredRearHeightMm:door?.valueAsNumber,fitAcknowledged:true,fitReferenceVersion:fitCatalogue.version});
 if(!van)return;
 state.van=van;state.compatibility='accepted';state.compatibilityNote='Customer confirmed their van dimensions and payload.';save();
 campaignEvent('van_selected',{fit_status:van.fitStatus,van_model:van.family,model_year:van.modelYear});
 step='verify';goto('configure');
});

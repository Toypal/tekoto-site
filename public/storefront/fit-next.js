'use strict';

// After a confirmed fit, show the price and the two next steps (reserve, or
// book a call) right beside the result, so the visitor is not left wondering
// what to do next.
(() => {
 const result=document.getElementById('fit-result'),price=document.getElementById('fit-next-price'),call=document.getElementById('fit-next-call');
 if(!result||!price||!call)return;
 let viewed=false,shown=false;
 const dialog=document.getElementById('fit-dialog');
 function showDialog(){
  if(!dialog||dialog.open||typeof dialog.showModal!=='function')return;
  const van=[...document.querySelectorAll('#registration-summary, #van-version')].map(e=>e.tagName==='SELECT'?(e.selectedOptions[0]?.value?e.selectedOptions[0].text:''):e.textContent.replace(/\s+/g,' ').trim()).filter(Boolean).join(' · ');
  const v=document.getElementById('fit-dialog-van');if(v)v.textContent=van;
  dialog.querySelector('.fit-dialog-price').hidden=Date.now()>=offerEnds;
  dialog.showModal();
 }
 if(dialog){
  dialog.querySelector('[data-fit-close]').addEventListener('click',()=>dialog.close());
  dialog.querySelector('[data-fit-continue]').addEventListener('click',()=>{dialog.close();const b=document.getElementById('continue-van');if(b&&!b.disabled)b.click()});
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 }
 const offerEnds=Date.parse('2027-02-01T00:00:00Z');
 function update(){
  const fits=result.classList.contains('yes');
  if(!fits)shown=false;
  price.hidden=!fits||Date.now()>=offerEnds;
  call.hidden=!fits;
  if(fits&&!shown){shown=true;showDialog()}
  if(fits&&!viewed){viewed=true;window.TekoToTracking?.event('view_item',{currency:'GBP',value:7995,content_name:'Tekoto two-module camper interior',content_type:'product',content_ids:['tekoto-standard']})}
 }
 new MutationObserver(update).observe(result,{attributes:true,attributeFilter:['class'],childList:true});
 update();
})();

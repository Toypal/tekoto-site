'use strict';

// After a confirmed fit, show the price and the two next steps (reserve, or
// book a call) right beside the result, so the visitor is not left wondering
// what to do next.
(() => {
 const result=document.getElementById('fit-result'),price=document.getElementById('fit-next-price'),call=document.getElementById('fit-next-call');
 if(!result||!price||!call)return;
 let viewed=false;
 const offerEnds=Date.parse('2027-02-01T00:00:00Z');
 function update(){
  const fits=result.classList.contains('yes');
  price.hidden=!fits||Date.now()>=offerEnds;
  call.hidden=!fits;
  if(fits&&!viewed){viewed=true;window.TekoToTracking?.event('view_item',{currency:'GBP',value:7995,content_name:'Tekoto two-module camper interior',content_type:'product',content_ids:['tekoto-standard']})}
 }
 new MutationObserver(update).observe(result,{attributes:true,attributeFilter:['class'],childList:true});
 update();
})();

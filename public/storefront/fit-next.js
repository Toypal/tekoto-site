'use strict';

// After a confirmed fit, show the price and the two next steps (reserve, or
// book a call) right beside the result, so the visitor is not left wondering
// what to do next.
(() => {
 const result=document.getElementById('fit-result'),price=document.getElementById('fit-next-price'),call=document.getElementById('fit-next-call');
 if(!result||!price||!call)return;
 const offerEnds=Date.parse('2027-02-01T00:00:00Z');
 function update(){
  const fits=result.classList.contains('yes');
  price.hidden=!fits||Date.now()>=offerEnds;
  call.hidden=!fits;
 }
 new MutationObserver(update).observe(result,{attributes:true,attributeFilter:['class'],childList:true});
 update();
})();

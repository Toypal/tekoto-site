document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-test-provider]');
  if(!button)return;
  button.disabled=true;
  const status=document.getElementById('test-status');
  status.textContent='Preparing the owner-only £1 checkout…';
  try{
    const response=await fetch('/api/checkout/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:button.dataset.testProvider,ownerTest:true,selection:{test:true,marketingConsent:window.TekoToTracking?.hasMarketingConsent()===true}})});
    const data=await response.json();
    if(!response.ok||!data.url)throw Error(data.error||'Checkout could not start');
    window.TekoToTracking?.event('test_checkout',{currency:'GBP',value:1,payment_type:button.dataset.testProvider,test_mode:true});
    location.href=data.url;
  }catch(error){status.textContent=error.message;button.disabled=false;}
});

/* Optional measurement is loaded only after an explicit visitor choice. */
(() => {
  // Private account URLs can contain a sign-in challenge reference.
  if (location.pathname === '/my-tekoto' || location.pathname.startsWith('/my-tekoto/') || location.pathname.startsWith('/brochure/')) return;
  const key = 'tekoto-cookie-choice-v2';
  let choice = null;
  let config = null;
  let analyticsReady = false;
  let clarityReady = false;
  let marketingReady = false;
  let adsReady = false, adsPage = '';
  const adsConsent = () => {const c=window.TekoToPrivacy?.get()||choice;return c?.marketing===true && c?.openaiAds===true;};
  const adsSurface = () => ['/', '/van-fit', '/catalogue','/checkout-result'].includes(location.pathname) && !new URLSearchParams(location.search).has('test');
  function startAds(ids) {
    if(adsReady || !ids.openaiAdsPixelId || !adsConsent() || !adsSurface())return;
    try {
      if(!window.oaiq){const q=function(){q.q.push(arguments);};q.q=[];window.oaiq=q;script('https://bzrcdn.openai.com/sdk/oaiq.min.js');}
      window.oaiq('consent',true);
      window.oaiq('init',{pixelId:ids.openaiAdsPixelId});adsReady=true;
    } catch {}
  }
  function adsMeasure(type,data,id){
    if(!adsReady||!adsConsent()||!adsSurface())return false;
    try { if(id)window.oaiq('measure',type,data,{event_id:id});else window.oaiq('measure',type,data);return true; } catch {return false;}
  }
  function adsEvent(type,id){
    if(!adsConsent()||!adsSurface())return;
    const send=()=>{
      if(type==='lead_created')return adsMeasure(type,{type:'customer_action'},id);
      if(type==='checkout_started')return adsMeasure(type,{type:'contents',amount:9900,currency:'GBP'});
      if(type==='contents_viewed')return adsMeasure(type,{type:'contents',contents:[{id:'tekoto-standard-system',name:'Tekoto two-module system'}]});
    };
    if(adsReady)send();else void activate().then(send).catch(()=>{});
  }
  async function adsMatch(email){
    if(!adsConsent()||!adsSurface())return;
    try {
      await activate();if(!adsReady||!adsConsent())return;
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.trim().toLowerCase()));
      if(adsConsent())window.oaiq('init',{user:{email_sha256:Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}});
    } catch {}
  }
  let lastPage = '';
  let initialized = false;
  const pending = [];
  let activation = null;
  let measurement=null;
  // Keep a consented first-party identity across checkout and its return page.
  // Prefer an existing GA client ID so server purchases join the same visitor.
  function identity(){
    if(measurement)return measurement;
    const cookie=document.cookie.match(/(?:^|;\s*)_ga=GA\d\.\d\.(\d+\.\d+)/)?.[1];
    let clientId=cookie,sessionId;
    try{clientId=clientId||localStorage.getItem('tekoto-ga-client');sessionId=sessionStorage.getItem('tekoto-ga-session');}catch{}
    if(!/^\d{1,20}\.\d{1,20}$/.test(clientId||'')){const random=new Uint32Array(1);crypto.getRandomValues(random);clientId=`${random[0]}.${Math.floor(Date.now()/1000)}`;}
    if(!/^\d{1,16}$/.test(sessionId||''))sessionId=String(Math.floor(Date.now()/1000));
    try{localStorage.setItem('tekoto-ga-client',clientId);sessionStorage.setItem('tekoto-ga-session',sessionId);}catch{}
    measurement={clientId,sessionId};return measurement;
  }
  async function measurementContext(){
    choice=window.TekoToPrivacy?.get()||choice;if(!choice?.analytics)return null;
    await activate();const current=identity();
    if(!analyticsReady)return current;
    const get=field=>new Promise(resolve=>{const timeout=setTimeout(()=>resolve(null),700);window.gtag('get',config.ga4MeasurementId,field,value=>{clearTimeout(timeout);resolve(value);});});
    const [clientId,sessionId]=await Promise.all([get('client_id'),get('session_id')]);
    if(/^\d{1,20}\.\d{1,20}$/.test(String(clientId||'')))current.clientId=String(clientId);
    if(/^\d{1,16}$/.test(String(sessionId||'')))current.sessionId=String(sessionId);
    return current;
  }
  function campaignParameters(){
    let variant='A';
    try { variant=new URLSearchParams(location.search).get('offer')||sessionStorage.getItem('tekoto-campaign-variant')||'A'; } catch {}
    return {campaign_variant:variant==='B'?'B':'A',experiment_id:'spring-message-v1'};
  }
  // Basic consent mode: no Google/Meta library or event request before consent.
  window.dataLayer = window.dataLayer || [];
  window.gtag = function(){ window.dataLayer.push(arguments); };
  window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  const consentState=()=>({analytics_storage:choice?.analytics?'granted':'denied',ad_storage:choice?.marketing?'granted':'denied',ad_user_data:choice?.marketing?'granted':'denied',ad_personalization:choice?.marketing?'granted':'denied'});
  function safeLocation(){
    const url=new URL(location.href), permitted=['gclid','gbraid','wbraid','utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
    for(const key of [...url.searchParams.keys()])if(!permitted.includes(key))url.searchParams.delete(key);
    return url.href;
  }
  try { choice = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  const script = (src) => { const tag = document.createElement('script'); tag.async = true; tag.src = src; document.head.appendChild(tag); };
  async function settings() {
    if (config) return config;
    try { config = await fetch('/tracking-config.json', {cache:'no-store'}).then(r => r.json()); }
    catch { config = {}; }
    return config;
  }
  async function activate() {
    if(activation)return activation;
    activation=activateOnce().finally(()=>{activation=null;});
    return activation;
  }
  async function activateOnce() {
    choice = window.TekoToPrivacy?.get() || choice;
    const ids = await settings();
    if(!Array.isArray(ids.allowedHosts)||!ids.allowedHosts.includes(location.hostname))return;
    window.gtag('consent','update',consentState());
    if (choice?.analytics && ids.ga4MeasurementId && !analyticsReady) {
      analyticsReady = true;
      window.gtag('js', new Date());
      window.gtag('config', ids.ga4MeasurementId, {client_id:identity().clientId,send_page_view:false, page_location:safeLocation(),allow_google_signals:!!choice?.marketing,allow_ad_personalization_signals:!!choice?.marketing});
      script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids.ga4MeasurementId)}`);
    }
    if (choice?.analytics && ids.clarityProjectId && !clarityReady && location.pathname !== '/checkout-result') {
      clarityReady = true;
      window.clarity = window.clarity || function(){ (window.clarity.q = window.clarity.q || []).push(arguments); };
      script(`https://www.clarity.ms/tag/${encodeURIComponent(ids.clarityProjectId)}`);
    }
    if (choice?.marketing && ids.metaPixelId && !marketingReady) {
      marketingReady = true;
      const fbq = function(){ fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
      fbq.queue = []; fbq.loaded = true; fbq.version = '2.0';
      window.fbq = fbq;
      window.fbq('set','autoConfig',false,ids.metaPixelId);
      window.fbq('init', ids.metaPixelId);
      script('https://connect.facebook.net/en_US/fbevents.js');
    }
    startAds(ids);
    if(adsReady && !adsPage && adsMeasure('page_viewed',{type:'contents'})){
      adsPage=location.pathname;
      if(adsPage==='/catalogue')adsEvent('contents_viewed');
    }
    initialized = true;
    page();
    while (pending.length) { const [name, parameters] = pending.shift(); event(name, parameters); }
  }
  function page(name) {
    if (!initialized || (!analyticsReady && !marketingReady)) return;
    const path = name || `${location.pathname}${location.hash || '#home'}`;
    if (path === lastPage) return;
    lastPage = path;
    if (analyticsReady) window.gtag('event','page_view',{send_to:config.ga4MeasurementId,page_path:path,page_title:document.title,page_location:safeLocation(),business:'TekoTo',...campaignParameters()});
    if (marketingReady) window.fbq('track','PageView',campaignParameters());
  }
  function event(name, parameters={}) {
    choice = window.TekoToPrivacy?.get() || choice;
    const {skip_google,skip_meta,event_callback,...publicParameters}=parameters;
    parameters={...campaignParameters(),...publicParameters};
    if (!choice?.analytics && !choice?.marketing) return false;
    if (!initialized) { pending.push([name, {...parameters,skip_google,skip_meta,event_callback}]); activate(); return true; }
    const commerce=['view_item','view_cart','add_to_cart','begin_checkout','add_shipping_info','add_payment_info','purchase'].includes(name);
    if(commerce&&!parameters.items){
      const queue=['begin_checkout','add_shipping_info','add_payment_info','purchase'].includes(name);
      parameters={...parameters,items:[{item_id:queue?'tekoto-queue-place':'tekoto-standard-system',item_name:queue?'TekoTo refundable queue place':'TekoTo two-module system',item_brand:'TekoTo',item_category:queue?'Refundable queue':'Camper system',price:parameters.value??(queue?99:9995),quantity:1}]};
    }
    // A verified queue purchase has one delivery owner: the server. Never race
    // a second browser purchase against the payment webhook.
    if (!skip_google && analyticsReady && choice?.analytics && !(name==='purchase'&&parameters.purchase_transport==='server')) window.gtag('event', name, {...parameters,...typeof event_callback==='function'?{event_callback}:{},send_to:config.ga4MeasurementId,page_location:safeLocation(),business:'Tekoto'});
    if (!skip_meta && marketingReady && choice?.marketing) {
      const metaNames={view_item:'ViewContent',add_to_cart:'AddToCart',begin_checkout:'InitiateCheckout',add_payment_info:'AddPaymentInfo',purchase:'Purchase',generate_lead:'Lead'};
      const meta=metaNames[name];
      if (meta) window.fbq('track',meta,parameters,parameters.event_id?{eventID:parameters.event_id}:undefined);
      else window.fbq('trackCustom',name==='test_purchase'?'TestPurchase':name,parameters,parameters.event_id?{eventID:parameters.event_id}:undefined);
    }
    return !!((analyticsReady && choice?.analytics) || (marketingReady && choice?.marketing));
  }
  async function queuePurchase(parameters,onGoogleDispatched){
    choice=window.TekoToPrivacy?.get()||choice;
    if(!choice?.analytics&&!choice?.marketing)return {googleQueued:false,metaQueued:false};
    await activate();choice=window.TekoToPrivacy?.get()||choice;
    event('purchase',{...parameters,event_callback:onGoogleDispatched});
    return {googleQueued:!parameters.skip_google&&parameters.purchase_transport!=='server'&&analyticsReady&&choice?.analytics===true,metaQueued:!parameters.skip_meta&&marketingReady&&choice?.marketing===true};
  }
  function closeBanner(){ document.getElementById('tekoto-cookie-banner')?.remove(); }
  function clearOptionalCookies(){document.cookie.split(';').forEach(part=>{const name=part.split('=')[0].trim();if(name.startsWith('_ga')||name==='_gid'||name==='_fbp'||name==='_fbc'||name==='_clck'||name==='_clsk'){document.cookie=`${name}=; Max-Age=0; path=/`;document.cookie=`${name}=; Max-Age=0; path=/; domain=tekoto.com`;}});if(!choice?.analytics){measurement=null;try{localStorage.removeItem('tekoto-ga-client');sessionStorage.removeItem('tekoto-ga-session');}catch{}}}
  function save(analytics,marketing){const revoke=(analyticsReady&&!analytics)||(clarityReady&&!analytics)||(marketingReady&&!marketing)||(adsReady&&!marketing);choice={analytics,marketing,openaiAds:marketing,at:new Date().toISOString()};if(window.TekoToPrivacy)window.TekoToPrivacy.set(choice);else try{localStorage.setItem(key,JSON.stringify(choice));}catch{}if(!marketing){try{if(adsReady)window.oaiq('consent',false);for(const n of ['__oppref','__obref'])for(const d of ['','; domain=tekoto.com'])document.cookie=n+'=; Max-Age=0; path=/'+d;}catch{}}closeBanner();lastPage='';if(!analytics||!marketing)clearOptionalCookies();window.dispatchEvent(new CustomEvent('tekoto:cookie-choice',{detail:{analytics,marketing}}));if(revoke)location.reload();else activate();}
  const previewCookiePrompt = location.protocol==='file:' || ['127.0.0.1','localhost'].includes(location.hostname);
  function banner(force=false){
    if (!force && choice?.at && typeof choice.analytics==='boolean' && typeof choice.marketing==='boolean' && (!choice.marketing || typeof choice.openaiAds==='boolean' || !window.TekoToPrivacy || !adsSurface())) return;
    if (document.getElementById('tekoto-cookie-banner')) return;
    const box=document.createElement('section');box.id='tekoto-cookie-banner';box.className='cookie-banner';box.setAttribute('aria-label','Cookie choices');
    box.innerHTML='<div><strong>Your privacy choices</strong><p>We use essential storage for van checks and reservations. Accept all also allows Google Analytics, Microsoft Clarity, Meta and OpenAI advertising measurement, including matching checkout events using a hashed email. You can change your choice later. <a href="#privacy" data-cookie-privacy>Privacy notice</a></p></div><div class="cookie-actions"><button type="button" data-cookie="all">Accept all</button><button type="button" data-cookie="necessary">Accept necessary</button></div>';
    box.addEventListener('click',e=>{const button=e.target.closest('[data-cookie]');if(!button)return;const all=button.dataset.cookie==='all';save(all,all);});
    document.body.appendChild(box);
  }
  window.TekoToTracking={page,event,queuePurchase,measurementContext,adsEvent,adsMatch,
    async adsPurchase(id){try{if(!adsConsent()||location.pathname!=='/checkout-result'||!/^reservation-[a-f0-9-]{36}$/.test(id))return false;await activate();return adsMeasure('order_created',{type:'contents',amount:9900,currency:'GBP'},id);}catch{return false;}},
    hasMarketingConsent:()=>!!(window.TekoToPrivacy?.get()||choice)?.marketing,hasAnalyticsConsent:()=>!!(window.TekoToPrivacy?.get()||choice)?.analytics,openChoices:()=>banner(true)};
  window.dispatchEvent(new Event('tekoto:tracking-ready'));
  document.addEventListener('click',e=>{if(e.target.closest('[data-cookie-settings]')){e.preventDefault();banner(true);}if(e.target.closest('[data-cookie-privacy]')){e.preventDefault();document.getElementById('privacy-dialog')?.showModal();}});
  if(!choice)clearOptionalCookies();
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>{banner(previewCookiePrompt);if(choice)activate();});
  else {banner(previewCookiePrompt);if(choice)activate();}
})();

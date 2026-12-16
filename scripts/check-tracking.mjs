import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const config=JSON.parse(fs.readFileSync('public/tracking-config.json','utf8'));
const source=fs.readFileSync('public/tracking.js','utf8');
async function browser({host='tekoto.com',choice={analytics:true,marketing:true},path='/',search=''}={}){
 const scripts=[],calls=[],listeners={};
 const context={URL,URLSearchParams,Date,Promise,console,crypto,Uint32Array,Event,setTimeout,clearTimeout,dispatchEvent(){},addEventListener(){},sessionStorage:{getItem:()=>null,setItem(){}},
  localStorage:{getItem:()=>JSON.stringify(choice),setItem(){}},
  location:{hostname:host,pathname:path,hash:'#configure',search,href:`https://${host}${path}${search}#configure`},
  fetch:async()=>({json:async()=>config}),
  document:{readyState:'complete',cookie:'',createElement:()=>({}),head:{appendChild:x=>scripts.push(x.src)},body:{appendChild(){}},getElementById:()=>null,addEventListener:(n,fn)=>listeners[n]=fn},
 };
 context.window=context;vm.createContext(context);vm.runInContext(source,context);
 for(let i=0;i<12;i++)await Promise.resolve();
 const google=()=>Array.from(context.dataLayer||[],x=>Array.from(x));
 return {context,scripts,google,meta:()=>Array.from(context.fbq?.queue||[],x=>Array.from(x)),calls,listeners};
}
const no=await browser({choice:{analytics:false,marketing:false}});
assert.equal(no.scripts.length,0);assert.equal(no.google().filter(x=>x[0]==='event').length,0);
assert.equal(no.google()[0][2].ad_storage,'denied');
const dev=await browser({host:'127.0.0.1'});
dev.context.TekoToTracking.event('purchase',{currency:'GBP',value:99});
assert.equal(dev.scripts.length,0);assert.equal(dev.google().filter(x=>x[0]==='event').length,0);
const account=await browser({path:'/my-tekoto'});
assert.equal(account.scripts.length,0);assert.equal(account.context.TekoToTracking,undefined);
const accepted=await browser({path:'/checkout-result',search:'?attempt=private&token=private&gclid=permitted'});
assert.equal(accepted.scripts.length,2);
assert.equal(accepted.google().find(x=>x[0]==='config')[1],'G-35WEBWHDRC');
assert.equal(accepted.meta().find(x=>x[0]==='init')[1],'1480411273955175');
for(const name of ['view_item','add_to_cart','begin_checkout','add_shipping_info','add_payment_info','purchase']){
 accepted.context.TekoToTracking.event(name,{currency:'GBP',value:name==='purchase'?99:9995,event_id:'tekoto-queue-example',transaction_id:'example'});
 const e=accepted.google().filter(x=>x[0]==='event'&&x[1]===name).at(-1);
 assert.equal(e[2].send_to,config.ga4MeasurementId);assert.equal(e[2].business,'Tekoto');
 assert.equal(e[2].currency,'GBP');assert.ok(e[2].items.length===1);
 assert.ok(!e[2].page_location.includes('private'));assert.ok(e[2].page_location.includes('gclid=permitted'));
}
assert.ok(accepted.meta().some(x=>x[0]==='track'&&x[1]==='AddToCart'));
assert.equal(accepted.meta().find(x=>x[1]==='Purchase')[3].eventID,'tekoto-queue-example');
const analyticsOnly=await browser({choice:{analytics:true,marketing:false}});
const variantB=await browser({search:'?offer=B'});
variantB.context.TekoToTracking.event('begin_checkout',{currency:'GBP',value:99});
assert.equal(variantB.google().find(x=>x[0]==='event'&&x[1]==='begin_checkout')[2].campaign_variant,'B');
assert.equal(variantB.meta().find(x=>x[1]==='InitiateCheckout')[2].campaign_variant,'B');
assert.equal(analyticsOnly.scripts.length,2);assert.ok(analyticsOnly.scripts.includes('https://www.clarity.ms/tag/ztorlfwmj4'));assert.ok(!accepted.scripts.some(x=>x.includes('clarity.ms')));assert.ok(!no.scripts.some(x=>x.includes('clarity.ms')));
assert.equal(analyticsOnly.google().find(x=>x[0]==='consent'&&x[1]==='update')[2].ad_user_data,'denied');
assert.equal(analyticsOnly.meta().length,0);
const funnel=fs.readFileSync('public/campaign-journey.js','utf8');
assert.match(funnel,/campaignEvent\('add_to_cart'/);assert.match(funnel,/campaignEvent\('add_shipping_info'/);
assert.match(funnel,/campaignEvent\('begin_checkout'/);assert.match(funnel,/campaignEvent\('add_payment_info'/);
assert.match(funnel,/campaign_variant:campaignVariant/);
const capi=fs.readFileSync('lib/meta.ts','utf8');
assert.match(capi,/test \? "TestPurchase" : "Purchase"/);
assert.match(capi,/tekoto-queue-\$\{attemptId\}/);
assert.match(capi,/value: test \? 1 : 99/);
console.log('PASS: TekoTo-only destinations, consent defaults/updates, localhost and private-account exclusion, clean URLs, ecommerce items, funnel events and Meta event-ID contract.');

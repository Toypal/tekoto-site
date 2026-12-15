import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {transform} from 'esbuild';
const read=f=>readFileSync(f,'utf8'), config=JSON.parse(read('public/tracking-config.json'));
const allowed={analytics:false,marketing:true,openaiAds:true}, id='reservation-'+crypto.randomUUID();
const flush=()=>new Promise(r=>setImmediate(r));
function browser(path,consent,search=''){
 const scripts=[];let choice=consent;
 const c={URL,URLSearchParams,Promise,crypto,TextEncoder,Uint8Array,console,Event,
  location:{hostname:'tekoto.com',pathname:path,href:'https://tekoto.com'+path+search,search,hash:''},
  localStorage:{getItem:()=>JSON.stringify(choice)},sessionStorage:{getItem:()=>null},
  TekoToPrivacy:{get:()=>choice},document:{cookie:'',readyState:'loading',getElementById(){},addEventListener(){},head:{appendChild(s){scripts.push(s.src)}},createElement(){return {}}},
  dispatchEvent(){},fetch:async()=>({json:async()=>config})};
 c.window=c;vm.createContext(c);vm.runInContext(read('public/tracking.js'),c);
 return {c,scripts,change:v=>{choice=v},calls:()=>Array.from(c.oaiq?.q||[],x=>Array.from(x)),tracker:c.TekoToTracking};
}
for(const choice of [allowed,{analytics:true,marketing:true},{marketing:false,openaiAds:true}]){
 const b=browser('/',choice);b.tracker.adsEvent('checkout_started');await flush();
 assert.equal(!!b.c.oaiq,choice===allowed);
 if(choice===allowed){
  b.tracker.adsEvent('lead_created');b.tracker.adsEvent('contents_viewed');await b.tracker.adsMatch(' test@example.invalid ');
  assert.equal(b.scripts.filter(s=>s.includes('oaiq')).length,1);
  assert.deepEqual(b.calls().filter(x=>x[0]==='measure').map(x=>x[1]),['page_viewed','checkout_started','lead_created','contents_viewed']);
  assert.equal(b.calls().find(x=>x[1]==='checkout_started')[2].amount,9900);
  assert.match(b.calls().find(x=>x[1]?.user)?.[1].user.email_sha256,/^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(b.calls()).includes('test@example.invalid'));
  b.change({marketing:false});b.tracker.adsEvent('lead_created');assert.equal(b.calls().filter(x=>x[1]==='lead_created').length,1);
 }
}
for(const path of ['/my-tekoto','/my-tekoto/order','/admin','/checkout-result?test=1']){
 const [p,q]=path.split('?');const b=browser(p,allowed,q?'?'+q:'');b.tracker?.adsEvent('checkout_started');await flush();assert.equal(b.c.oaiq,undefined);
}
const b=browser('/checkout-result',allowed);assert.equal(await b.tracker.adsPurchase('not-valid'),false);assert.equal(await b.tracker.adsPurchase(id),true);
const order=b.calls().find(x=>x[1]==='order_created');assert.equal(order[2].amount,9900);assert.equal(order[2].currency,'GBP');assert.equal(order[3].event_id,id);
const source=(await transform(read('lib/openai-ads.ts').replace(/^import .*?;$/gm,''),{loader:'ts',format:'cjs'})).code;
const tasks=[],posts=[];const s={module:{exports:{}},exports:{},config,env:{},crypto,TextEncoder,Uint8Array,URL,Date,AbortSignal,
 waitUntil:p=>tasks.push(p),fetch:async(u,o)=>{posts.push([u,JSON.parse(o.body)]);return {ok:true}},console:{warn(){}}};
vm.createContext(s);vm.runInContext(source,s);const {openaiCheckoutContext,scheduleOpenaiPurchase}=s.module.exports;
const req=new Request('https://tekoto.com/api/checkout/start',{headers:{cookie:'__oppref=opaque%2Fraw; __obref=browser-ref'}});
const both={marketingConsent:true,openaiAdsConsent:true};
assert.equal(openaiCheckoutContext(req,both,true).openaiOrderId,undefined);
assert.equal(openaiCheckoutContext(req,{marketingConsent:true},false).openaiOrderId,undefined);
const saved=openaiCheckoutContext(req,both,false);assert.match(saved.openaiOrderId,/^reservation-/);assert.equal(saved.openaiOppref,'opaque%2Fraw');
const send=(row={...saved,openaiOrderId:id,marketingConsent:true})=>scheduleOpenaiPurchase(JSON.stringify(row),'test@example.invalid',new Date().toISOString());
send();assert.equal(tasks.length,0);s.env.OPENAI_ADS_CONVERSIONS_API_KEY='local-fixture';send({});assert.equal(tasks.length,0);send();await Promise.all(tasks);
const [url,body]=posts[0],event=body.events[0];assert.equal(new URL(url).searchParams.get('pid'),config.openaiAdsPixelId);assert.equal(event.id,order[3].event_id);assert.equal(event.type,order[1]);assert.equal(event.data.amount,9900);assert.equal(event.action_source,'web');assert.equal(event.oppref,'opaque%2Fraw');assert.equal(event.user.obref,'browser-ref');assert.equal(event.source_url,'https://tekoto.com/checkout-result');assert.ok(!JSON.stringify(body).includes('@'));
s.fetch=async()=>{throw Error('network unavailable')};send();await Promise.all(tasks);
console.log('PASS: consent, private surfaces, supported events, hashed matching, £99 payment and shared identifier, missing key and network failures. No external calls.');

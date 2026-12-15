import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { transform } from 'esbuild';
const read=f=>fs.readFileSync('public/'+f,'utf8');
function browser(saved=null){
 const storage=new Map(saved?[['tekoto-cookie-choice-v2',JSON.stringify(saved)]]:[]),listeners={},scripts=[];
 const c={URL,URLSearchParams,Date,Promise,Event,crypto,Uint32Array,setTimeout,clearTimeout,CustomEvent:class extends Event{constructor(n,o){super(n);this.detail=o.detail;}},console,
  location:{pathname:'/',hash:'#home',href:'https://tekoto.com/',hostname:'tekoto.com',search:'',reload(){}},
  localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem:()=>null},
  document:{readyState:'loading',title:'TekoTo',cookie:'',head:{appendChild:e=>scripts.push(e)},createElement:()=>({}),addEventListener(){},getElementById:()=>null},
  fetch:async()=>({json:async()=>({ga4MeasurementId:'G-TEKOTO',metaPixelId:'1480411273955175',allowedHosts:['tekoto.com']})}),
  addEventListener:(n,fn)=>(listeners[n]??=[]).push(fn),dispatchEvent:e=>(listeners[e.type]||[]).forEach(fn=>fn(e))};
 c.window=c;vm.createContext(c);vm.runInContext(read('privacy-choice.js'),c);return {c,storage,listeners,scripts};
}
const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve();};
// Stored Accept all survives optional tracker absence, reload and stale in-memory state.
const b=browser({analytics:true,marketing:true,at:'2026-11-09T18:00:00Z'});
assert.equal(b.c.TekoToPrivacy.get().marketing,true);
vm.runInContext(read('tracking.js'),b.c);
assert.equal(b.c.TekoToTracking.event('purchase',{value:99,currency:'GBP',transaction_id:'fixture',event_id:'tekoto-queue-fixture'}),true);
await flush();
const google=b.c.dataLayer.map(x=>[...x]).filter(x=>x[0]==='event'&&x[1]==='purchase');
const meta=b.c.fbq.queue.filter(x=>x[0]==='track'&&x[1]==='Purchase');
assert.equal(google.length,1);assert.equal(meta.length,1);
assert.equal(google[0][2].value,99);assert.equal(google[0][2].send_to,'G-TEKOTO');
assert.equal(meta[0][3].eventID,'tekoto-queue-fixture');
b.c.TekoToPrivacy.set({analytics:false,marketing:false,at:'later'});
assert.equal(b.c.TekoToTracking.hasMarketingConsent(),false);
assert.equal(b.c.TekoToTracking.event('purchase',{value:99}),false);
// Necessary-only never loads optional libraries or sends purchases.
const denied=browser({analytics:false,marketing:false});vm.runInContext(read('tracking.js'),denied.c);
assert.equal(denied.c.TekoToTracking.event('purchase',{value:99}),false);assert.equal(denied.scripts.length,0);
// Result page: race, later consent, duplicate reload; no payment provider requests.
const result=browser();const nodes={};result.c.document.getElementById=id=>nodes[id]??={textContent:'',insertAdjacentElement(){}};
result.c.document.createElement=()=>({appendChild(){}});
result.c.location.search='?provider=stripe&attempt=fixture';
result.c.fetch=async()=>({ok:true,json:async()=>({sandbox:false,queueNumber:13,reference:'fixture',confirmationStatus:'sent'})});
vm.runInContext(read('checkout-result.js'),result.c);await flush();
assert.equal(result.storage.has('tekoto-google-purchase-dispatched-fixture'),false);
let googleCount=0,metaCount=0;
result.c.TekoToTracking={queuePurchase:async p=>{if(!p.skip_meta)metaCount++;return {googleQueued:false,metaQueued:true};}};
result.c.dispatchEvent(new Event('tekoto:tracking-ready'));await flush();
assert.equal(result.storage.has('tekoto-google-purchase-dispatched-fixture'),false);
assert.equal(result.storage.get('tekoto-meta-purchase-queued-fixture'),'1');
result.c.TekoToTracking.queuePurchase=async(p,callback)=>{if(!p.skip_google){googleCount++;callback();}if(!p.skip_meta)metaCount++;return {googleQueued:true,metaQueued:true};};
result.c.dispatchEvent(new Event('tekoto:cookie-choice'));await flush();
assert.equal(result.storage.get('tekoto-google-purchase-dispatched-fixture'),'1');assert.equal(googleCount,1);assert.equal(metaCount,1);
result.c.dispatchEvent(new Event('tekoto:cookie-choice'));await flush();assert.equal(googleCount,1);assert.equal(metaCount,1);
assert.match(fs.readFileSync('public/campaign-journey.js','utf8'),/marketingConsent:privacy.marketing===true,analyticsConsent:privacy.analytics===true/);
// Server CAPI: exact dataset/event ID/value, denied consent, and rejected response.
const metaSource=(await transform(fs.readFileSync('lib/meta.ts','utf8').replace('import { env } from "cloudflare:workers";',''),{loader:'ts',format:'cjs'})).code;
let requests=[];const server={exports:{},module:{exports:{}},env:{META_TEKOTO_PIXEL_ID:'1480411273955175',META_TEKOTO_CAPI_TOKEN:'fixture-token'},crypto,TextEncoder,AbortController,setTimeout,clearTimeout,console:{info(){},error(){}},fetch:async(url,options)=>{requests.push({url,body:JSON.parse(options.body)});return {ok:true,status:200,json:async()=>({events_received:1})};}};
vm.createContext(server);vm.runInContext(metaSource,server);
await server.module.exports.sendMetaQueuePurchase('fixture','fixture@example.invalid',false,'fixture');assert.equal(requests.length,0);
await server.module.exports.sendMetaQueuePurchase('fixture','fixture@example.invalid',true,'fixture');
assert.equal(requests.length,1);assert.match(requests[0].url,/1480411273955175\/events$/);
assert.equal(requests[0].body.data[0].event_name,'Purchase');assert.equal(requests[0].body.data[0].event_id,'tekoto-queue-fixture');assert.equal(requests[0].body.data[0].custom_data.value,99);
server.fetch=async()=>({ok:false,status:400,json:async()=>({error:{code:190}})});
await assert.rejects(server.module.exports.sendMetaQueuePurchase('fixture','fixture@example.invalid',true,'fixture'),/code 190/);
console.log('PASS: Accept all, necessary-only, fresh consent, Google/Meta £99 payloads, delayed tracker, later acceptance and purchase deduplication. No real payments or advertising events sent.');

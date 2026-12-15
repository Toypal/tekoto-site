import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {transform} from 'esbuild';
const code=(await transform(fs.readFileSync('lib/google-purchase.ts','utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code;
const selection={analyticsConsent:true,marketingConsent:true,campaignVariant:'A',googleMeasurement:{clientId:'123456.1794930000',sessionId:'1794930000'},email:'must-not-be-sent@example.invalid'};
function fixture({consent=true,paid=true,refund=null,key=true,validationError=false}={}){
 const jobs=new Map(),requests=[];
 const database={prepare:sql=>({bind:(...args)=>({
  first:async()=>sql.includes('SELECT q.paid_at')?(paid?{paid_at:new Date().toISOString(),selection_json:JSON.stringify({...selection,analyticsConsent:consent}),refund_status:refund}:null):sql.includes('SELECT status,detail')?jobs.get(args[0]):null,
  run:async()=>{if(sql.startsWith('INSERT INTO tracking_deliveries')){if(jobs.has(args[0]))return {meta:{changes:0}};jobs.set(args[0],{status:'sending'});return {meta:{changes:1}};}if(sql.startsWith('UPDATE tracking_deliveries')){jobs.set(args.at(-1),{status:sql.includes("status='transport_accepted'")?'transport_accepted':'review_required',detail:args[0]});return {meta:{changes:1}};}throw Error(sql);}
 })})};
 const ctx={module:{exports:{}},exports:{},env:{DB:database,...key?{GA4_API_SECRET:'test-secret'}:{}},Date,AbortSignal,JSON,fetch:async(url,o)=>{requests.push({url,body:JSON.parse(o.body)});return {ok:true,status:url.includes('/debug/')?200:204,json:async()=>({validationMessages:validationError?[{validationCode:'VALUE_INVALID'}]:[]})};}};
 vm.createContext(ctx);vm.runInContext(code,ctx);return {api:ctx.module.exports,requests,jobs};
}
const f=fixture();
const clean=f.api.googleContext({...selection,googleMeasurement:{clientId:'email@example.invalid',sessionId:'bad'}});assert.equal(clean.analyticsConsent,true);assert.equal(clean.googleMeasurement.clientId,null);
assert.equal(f.api.googleContext({...selection,analyticsConsent:false}).googleMeasurement,null);
const payload=f.api.googlePurchasePayload('existing-transaction',selection,new Date().toISOString());assert.equal(payload.events[0].params.value,99);assert.equal(payload.events[0].params.currency,'GBP');assert.equal(payload.events[0].params.transaction_id,'existing-transaction');assert.equal(payload.client_id,selection.googleMeasurement.clientId);assert.ok(!JSON.stringify(payload).includes(selection.email));
assert.throws(()=>f.api.googlePurchasePayload('old',selection,'2020-01-01'),/72-hour/);
const results=await Promise.all([f.api.ensureGoogleQueuePurchase('one-paid-order'),f.api.ensureGoogleQueuePurchase('one-paid-order')]);assert.ok(results.some(r=>r.status==='transport_accepted'));assert.equal(f.requests.length,2);assert.match(f.requests[0].url,/\/debug\/mp\/collect/);assert.match(f.requests[1].url,/\/mp\/collect/);assert.equal(f.requests[1].body.events[0].params.transaction_id,'one-paid-order');
await f.api.ensureGoogleQueuePurchase('one-paid-order');assert.equal(f.requests.length,2);
for(const options of [{consent:false},{paid:false},{refund:'succeeded'},{key:false}]){const t=fixture(options);await t.api.ensureGoogleQueuePurchase('blocked');assert.equal(t.requests.length,0);}
const invalid=fixture({validationError:true});assert.equal((await invalid.api.ensureGoogleQueuePurchase('invalid')).status,'review_required');assert.equal(invalid.requests.length,1);
const browser=fs.readFileSync('public/tracking.js','utf8');assert.match(browser,/name==='purchase'&&parameters.purchase_transport==='server'/);assert.match(fs.readFileSync('app/api/checkout/start/route.ts','utf8'),/googleContext\(input.ownerTest\?\{\}:selected\)/);
console.log('PASS: consent and Google identity persisted; denied/unpaid/refunded/test exclusions; exact £99 payload with no PII; Google validation before collection; one delivery under concurrency and reload; browser/server duplicate suppression. Fake Google only: no money or reporting events.');

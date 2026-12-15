import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {buildSync} from 'esbuild';
const compiled=buildSync({entryPoints:['lib/vehicle-fit.ts'],bundle:true,write:false,format:'esm'}).outputFiles[0].text;
const rules=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const catalogue=rules.catalogue;
const selection=(id,year)=>{const p=catalogue.profiles.find(p=>p.id===id);return {profileId:id,modelYear:year,family:p.family,fitAcknowledged:true,fitReferenceVersion:catalogue.version};};
const reference=JSON.parse(fs.readFileSync('public/van-dimension-reference.json','utf8'));
assert.doesNotMatch(fs.readFileSync('app/my-tekoto/fit-review.tsx','utf8'),/Chosen module height|<select name="heightSetting"/);
assert.deepEqual(reference.module.heightSettings.filter(height=>1886>=height),[1860]);
assert.deepEqual(reference.module.heightSettings.filter(height=>1786>=height),[]);
function context(variant){
 const storage=new Map(),events=[];
 const c={console,Intl,Date,URLSearchParams,crypto,Promise,FormData,
  localStorage:{getItem:()=>null,setItem(){}},sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  location:{hash:'#home',search:`?offer=${variant}`},fetch:async()=>({ok:true,json:async()=>({valid:false})}),
  document:{addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]},
  addEventListener(){},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},requestAnimationFrame(){},
 };
 c.window=c;c.TekotoVehicleFit=rules;c.TekoToTracking={event:(...args)=>events.push(args),page(){}};vm.createContext(c);
 for(const file of ['model.js','vans.js','van-fit.js','app.js','launch-overrides.js','campaign-journey.js','vehicle-fit-form.js'])vm.runInContext(fs.readFileSync('public/'+file,'utf8').replaceAll('render();','void 0;'),c,{filename:file});
 c.fixture=rules.confirmedVehicle(selection('ducato-32',2025));
 vm.runInContext("februaryOffer={code:campaignVariant==='B'?'SPRING2000':'TEKOTO2000',discountPence:200000,systemPricePence:799500};state.van=fixture;state.delivery={method:'delivery',pence:25000,confirmed:true}",c);
 return c;
}
for(const variant of ['A','B']){
 const c=context(variant),run=x=>vm.runInContext(x,c),home=run('home()'),fit=run('compatibility()'),initial=run('configure()');
 assert.equal((home.match(/<(?:button|a)\b/g)||[]).length,1);
 assert.match(home,/href="#compatibility">Check if it fits my van/);assert.match(home,/free fit check/);assert.match(home,/Production batch £7,995/);
 assert.doesNotMatch(home,/45%|10%|days|inspection|catalogue|data-choose-queue|data-hero-video-consent|<form|<details/i);
 assert.match(fit,/full product view/);assert.match(fit,/uk-sample-living-wide.jpg/);assert.match(fit,/integrated drain valve and discharge hose/);
 assert.equal((fit.match(/type="submit"/g)||[]).length,1);assert.match(fit,/Continue to £99 reservation/);
 assert.match(fit,/It fits/);assert.doesNotMatch(fit,/queuePlan|45%|10%|pay by|data-provider|name="email"/i);
 assert.equal((initial.match(/name="queuePlan"/g)||[]).length,2);assert.doesNotMatch(initial,/data-provider|name="queuePlan"[^>]*checked/);
 run("state.queuePlan='batch'");const batch=run('configure()');assert.match(batch,/£3,498.75 after your £99 credit/);assert.match(batch,/£3,597.75 after inspection/);assert.match(batch,/£799.50 after shipment and UK customs clearance/);
 assert.match(batch,/about 90 days from production start/);assert.match(batch,/after the final 10% payment/);assert.match(batch,/Felixstowe or Southampton/);
 assert.match(batch,/href="\/queue-terms"/);assert.doesNotMatch(batch,/£9,896|<aside|<figure|catalogue|What happens after/);
 run("state.queuePlan='stock'");const stock=run('configure()');
 assert.match(stock,/£9,896/);assert.match(stock,/out of stock/i);assert.match(stock,/two weeks do not start today/);
 assert.match(stock,/queue-terms[?]plan=stock/);assert.doesNotMatch(stock,/45%|10%|90 days|<aside|<figure/);
 for(const page of [batch,stock]){
  assert.equal((page.match(/name="email"/g)||[]).length,1);assert.match(page,/Pay £99 by card/);assert.match(page,/Pay £99 with PayPal/);
  assert.ok(page.indexOf('queue-terms-check')<page.indexOf('Pay £99 by card'));assert.doesNotMatch(page,/£8,245|£250|£700|February|next-payment|to-contact/);
 }
 run("state.queuePlan='batch';state.fitDraft={...state.van,modelYear:'unknown'}");assert.match(run('compatibility()'),/We can check this van/);
 run('februaryOffer=null;launchPromoInput=""');assert.doesNotMatch(run('home()+configure()'),/£7,995|save £2,000/);
 const receipt=fs.readFileSync('public/checkout-result.js','utf8');assert.match(receipt,/Open My Tekoto/);assert.doesNotMatch(receipt,/What happens next|nextStep|later system price/);

}
assert.equal(catalogue.families.length,15);
assert.equal(catalogue.profiles.filter(p=>catalogue.families.includes(p.family)).length,70);
assert.equal(new Set(catalogue.profiles.map(p=>p.id)).size,catalogue.profiles.length);
for(const p of catalogue.profiles){
 for(const year of [p.firstYear,p.lastYear]){
  const van=selection(p.id,year);
  assert.equal(rules.lookupVanFit(van).id,p.id);
  assert.equal(!!rules.confirmedVehicle(van),['fits','paper'].includes(p.result));
 }
 assert.equal(rules.lookupVanFit(selection(p.id,p.firstYear-1)),undefined);
}
const valid=selection('transit-19',2025);
for(const overrides of [{profileId:'missing'},{family:'Fiat Ducato'},{modelYear:'unknown'},{fitAcknowledged:false},{fitAcknowledged:'true'},{fitReferenceVersion:'old'},{profileId:'transit-18',fitStatus:'fits'}]){
 assert.equal(rules.confirmedVehicle({...valid,...overrides}),null);
}
assert.equal(rules.confirmedVehicle(valid).fitStatus,'paper');
assert.equal(rules.confirmedVehicle(selection('sprinter-9',2025)).fitStatus,'paper');
assert.equal(rules.confirmedVehicle(selection('transit-17',2025)),null);
assert.equal(rules.confirmedVehicle(selection('custom-40',2020)),null);
assert.equal(rules.confirmedVehicle(selection('transit-22',2025)).fitStatus,'paper');
console.log('PASS: shortlist by build year, confirmed and on-paper fit, mismatches, stale selections and both £99 queues.');

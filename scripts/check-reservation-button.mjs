import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('lib/storefront.html','utf8');
const checkboxTags=[...html.matchAll(/<input\b[^>]*type="checkbox"[^>]*>/g)].map(m=>m[0]).filter(t=>/name="(?:terms|marketing|reservationAcknowledged)"/.test(t));
const checks=checkboxTags.map(t=>({name:t.match(/name="([^"]+)"/)[1],required:/\srequired(?:\s|>)/.test(t),checked:false}));
assert.ok(checks.some(c=>c.name==='terms'&&c.required));
assert.ok(!checks.find(c=>c.name==='marketing').required);
function node(){const listeners=new Map();return {listeners,value:'',textContent:'',hidden:false,disabled:false,classList:{toggle(){}},setAttribute(){},replaceChildren(){},append(){},focus(){},scrollIntoView(){},showModal(){},setCustomValidity(){},reportValidity(){return true},addEventListener(kind,fn){const a=listeners.get(kind)||[];a.push(fn);listeners.set(kind,a)},fire(kind,event={}){return Promise.all((listeners.get(kind)||[]).map(fn=>fn(event)))}}}
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
const form=get('#reservation-form'),button=get('#reservation-pay');button.disabled=true;
form.elements={name:{value:'Fixture'},email:node(),emailConfirm:node(),phone:node()};form.elements.email.value=form.elements.emailConfirm.value='fixture@example.invalid';for(const c of checks)form.elements[c.name]=c;
form.querySelectorAll=()=>checks.filter(c=>c.required);
const card=get('batch-card');card.dataset={reservationPlan:'batch'};card.querySelector=get;
const store=new Map([['tekoto-reservation-plan','batch']]),records={records:[]},calls=[],pending=[];
let provider='stripe';const window=node(),document=node();document.querySelector=selector=>selector==='[data-reservation-plan="batch"]'?card:get(selector);document.querySelectorAll=()=>[card];document.createElement=node;
const context={console,window,document,$:get,crypto,URL,Date,matchMedia:()=>({matches:true}),requestAnimationFrame:fn=>fn(),state:{registration:null},VAN_FIT_REFERENCE:{sha256:'fixture'},location:{hostname:'localhost'},TekotoPhone:{fill(){},read:()=>'+447700900123'},row:()=>({id:'fixture',verdict:'Fits'}),read:()=>records,save:()=>true,sessionStorage:{getItem:key=>store.get(key)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},FormData:class{get(key){if(key==='provider')return provider;if(form.elements[key]?.checked!==undefined)return form.elements[key].checked?'on':null;return form.elements[key]?.value||''}},TekotoReservation:{offer:()=>({available:true,total:799500}),money:v=>String(v),delivery:()=>({date:'2027-03-01',month:'March 2027'}),schedule:()=>[],terms:()=>'',VERSION:'fixture',create:input=>({...input,source:'reservation',decisionSnapshot:input.row}),prepare(){}},fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return new Promise(resolve=>pending.push(resolve))}};
vm.createContext(context);vm.runInContext(fs.readFileSync('public/storefront/reservation-ui.js','utf8'),context);
assert.equal(button.disabled,true);
const required=checks.filter(c=>c.required);
for(let mask=0;mask<(1<<required.length)-1;mask++){
 required.forEach((c,i)=>c.checked=!!(mask&(1<<i)));await form.fire('change');assert.equal(button.disabled,true);await form.fire('submit',{preventDefault(){}});assert.equal(calls.length,0);
}
for(const method of ['stripe','paypal']){
 provider=method;for(const c of required)c.checked=true;form.elements.marketing.checked=false;await form.fire('change');assert.equal(button.disabled,false);
 const attempt=form.fire('submit',{preventDefault(){}});await Promise.resolve();await Promise.resolve();assert.equal(button.disabled,true);assert.equal(calls.at(-1).body.provider,method);assert.equal(calls.at(-1).body.productEmailConsent,false);
 await form.fire('submit',{preventDefault(){}});assert.equal(calls.filter(c=>c.body.provider===method).length,1);
 required[0].checked=false;await form.fire('change');pending.shift()({ok:false,json:async()=>({error:'Fixture provider unavailable'})});await attempt;assert.equal(button.disabled,true);
 for(const c of required)c.checked=true;await form.fire('change');assert.equal(button.disabled,false);required[0].checked=false;await window.fire('pageshow');assert.equal(button.disabled,true);
}
assert.equal(calls.length,2);assert.ok(calls.every(c=>c.url==='/api/reservation/start'));
console.log('PASS: all incomplete required-checkbox combinations block checkout; card and PayPal share the gate; optional marketing remains independent; busy/repeated submit, untick-after-error and back navigation preserve the disabled state. Simulated provider only.');

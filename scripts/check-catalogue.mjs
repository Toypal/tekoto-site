import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import vm from "node:vm";
import ts from "typescript";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
function load(p,imports={}){
  const exports={};
  const src=ts.transpile(read(p),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
  vm.runInNewContext(src,{exports,require:key=>imports[key]||{},Request,Response,TextEncoder,URL,crypto,Date});
  return exports;
}
const {requestCatalogue}=load("lib/catalogue.ts",{"./verification":load("lib/verification.ts")});
const conn=new DatabaseSync(":memory:");
conn.exec(read("drizzle/0011_catalogue_requests.sql"));
const db=()=>({prepare(query){return {bind(...values){const stmt=conn.prepare(query);return {first:async()=>stmt.get(...values),run:async()=>({meta:stmt.run(...values)})};}};}});
const url="https://tekoto.com/api/catalogue";
let deliveries=[];
const deliver=async(...args)=>{deliveries.push(args);return true;};
const data={email:"  Reader@realmail.uk  ",purpose:"catalogue-v1",source:"exit",variant:"B"};
async function post(fields={},send=deliver,origin="https://tekoto.com",ip="192.0.2.1"){
  return requestCatalogue(new Request(url,{method:"POST",headers:{origin,"Content-Type":"application/json","cf-connecting-ip":ip},body:JSON.stringify({...data,...fields})}),db,send);
}
assert.equal((await post({},deliver,"https://elsewhere.uk")).status,403);
assert.equal((await post({email:"wrong"})).status,400);
assert.equal((await post({website:"robot"})).status,200);
assert.equal(deliveries.length,0);
assert.equal((await post()).status,200);
assert.equal((await post()).status,200);
assert.equal(deliveries.length,1);
assert.equal(deliveries[0][0],"reader@realmail.uk");
assert.match(deliveries[0][2],/https:\/\/tekoto\.com\/catalogue/);
assert.match(deliveries[0][3],/^[a-zA-Z0-9_-]{8,120}$/);
assert.ok(conn.prepare("select sent_at from catalogue_requests where variant='B' and source='exit'").get().sent_at);
const other={email:"second@realmail.uk",source:"footer"};
let failedKey;
assert.equal((await post(other,async(...args)=>{failedKey=args[3];return false;})).status,503);
assert.equal((await post(other)).status,429);
conn.prepare("update catalogue_requests set last_attempt=0 where email=?").run(other.email);
assert.equal((await post(other)).status,200);
assert.equal(deliveries.at(-1)[3],failedKey);
for(let i=0;i<12;i++)assert.equal((await post({email:"qa"+i+"@realmail.uk"},deliver,undefined,"192.0.2.2")).status,200);
assert.equal((await post({email:"extra@realmail.uk"},deliver,undefined,"192.0.2.2")).status,429);
const page=read("app/catalogue/page.tsx");
for(const [,image] of page.matchAll(/"([\w-]+\.jpg)"/g))assert.ok(readFileSync(new URL("../public/images/"+image,import.meta.url)).length);
const invite=read("app/catalogue-invite.tsx");
assert.doesNotMatch(invite,/addEventListener\("(scroll|wheel|touchmove|beforeunload|popstate)"|pushState\(|setTimeout\(/);
// Exercise the same listeners the client attaches. No scrolling, elapsed time or tab switch can open the dialog.
function visit({hash="",fine=true,touch=!fine,overlay=false,storage=new Map()}={}){
  const listeners=new Map(), effects=[], refs=[];
  let now=0;
  const target={addEventListener:(s,fn)=>listeners.set(s,fn),removeEventListener:s=>listeners.delete(s)};
  const doc={...target,documentElement:target,hasFocus:()=>true,visibilityState:"visible",querySelector:()=>overlay?{}:null};
  const location={pathname:"/",hash};
  const hooks={useRef(v){const r={current:v};refs.push(r);return r;},useEffect(f){effects.push(f);},useState(v){return [v,()=>{}];}};
  const exp={};const js=ts.transpile(invite,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX});
  vm.runInNewContext(js,{exports:exp,require:n=>n==="react"?hooks:{jsx:()=>null,jsxs:()=>null},document:doc,window:{...target,innerWidth:400},location,performance:{now:()=>now},matchMedia:q=>({matches:q.includes("coarse")?touch:fine}),sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  exp.default();const d={open:false,showModal(){this.open=true;},close(){this.open=false;}};refs[0].current=d;effects.forEach(f=>f());
  const emit=(k,v={})=>listeners.get(k)?.(v);
  const point=(event,y,kind="mouse")=>emit(event,{isTrusted:true,clientX:170,clientY:y,pointerType:kind,buttons:0,relatedTarget:null});
  const click=selector=>emit("click",{isTrusted:true,target:{closest:q=>q.includes(selector)?{}:null}});
  const exit=(kind="mouse")=>{for(const y of [150,95,40,6]){point("pointermove",y,kind);point("mousemove",y,kind);now+=20;}point("pointerleave",0,kind);point("mouseleave",0,kind);};
  return {d,doc,location,emit,exit,point,click,engage:()=>click("view-catalogue"),age:()=>{now+=30000;}};
}
for(const hash of ['','#home','#configure']){
 const v=visit({hash});v.age();v.engage();v.exit();v.click('data-email-catalogue');assert.equal(v.d.open,false,'No catalogue or exit popup on landing or checkout');
}
const fit=visit({hash:'#compatibility'});fit.age();fit.engage();fit.exit();assert.equal(fit.d.open,false);
fit.click('data-email-catalogue');assert.equal(fit.d.open,true,'explicit request inside fit-page gallery');
fit.location.hash='#configure';fit.emit('hashchange');assert.equal(fit.d.open,false);
console.log("Catalogue: explicit gallery request only, no exit diversion, existing email delivery and rate limits passed.");

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {transform} from 'esbuild';
const sql=new DatabaseSync(':memory:');
sql.exec(fs.readFileSync('drizzle/0013_superb_green_goblin.sql','utf8'));sql.exec('CREATE TABLE catalogue_limits(bucket TEXT PRIMARY KEY,until_ms INTEGER,hits INTEGER)');
const database={prepare(query){let args=[];return {bind(...v){args=v;return this},async run(){const r=sql.prepare(query).run(...args);return {meta:{changes:Number(r.changes)}}},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}}}}};
let failMail=false;const messages=[],keys=new Set();
const source=(await transform(fs.readFileSync('lib/brochure.ts','utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code;
const phoneContext={module:{exports:{}},exports:{}};vm.createContext(phoneContext);vm.runInContext((await transform(fs.readFileSync('lib/contact-phone.ts','utf8'),{loader:'ts',format:'cjs'})).code,phoneContext);
const contentContext={module:{exports:{}},exports:{},BOOKING_URL:'https://cal.com/tekoto-van-camper-consultation/15min'};vm.createContext(contentContext);vm.runInContext((await transform(fs.readFileSync('lib/email-funnel-content.ts','utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code,contentContext);
const identityContext={module:{exports:{}},exports:{}};vm.createContext(identityContext);vm.runInContext((await transform(fs.readFileSync('lib/contact-identity.ts','utf8'),{loader:'ts',format:'cjs'})).code,identityContext);
const ledgerContext={module:{exports:{}},exports:{},db:()=>database,contactKey:identityContext.module.exports.contactKey,digest:async s=>s,provider:async()=>({data:[]}),Date,URL,JSON,Set};vm.createContext(ledgerContext);vm.runInContext((await transform(fs.readFileSync('lib/brochure-delivery.ts','utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code,ledgerContext);
const ctx={...ledgerContext.module.exports,funnelEmails:contentContext.module.exports.funnelEmails,contactPhone:phoneContext.module.exports.contactPhone,module:{exports:{}},exports:{},safeFunnelSignal:async()=>false,env:{TEKOTO_MAIL_WEBHOOK_SECRET:'fixture-only'},db:()=>database,crypto,TextEncoder,Uint8Array,Date,URL,Response,console,
 normalizeEmail:v=>typeof v==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v.trim().toLowerCase():'',
 sendDocumentMail:async(email,subject,body,key)=>{if(failMail)return false;if(!keys.has(key)){keys.add(key);messages.push({email,subject,body,key})}return true;}};
vm.createContext(ctx);vm.runInContext(source,ctx);const api=ctx.module.exports;
assert.equal(api.brochureFormOrigin(new Request('https://tekoto.com/api/brochure/confirm',{headers:{Origin:'https://other.invalid','sec-fetch-site':'cross-site'}})),false);
assert.equal(api.brochureFormOrigin(new Request('https://tekoto.com/api/brochure/confirm',{headers:{Origin:'null','sec-fetch-site':'cross-site'}})),false);
assert.equal(api.brochureFormOrigin(new Request('https://tekoto.com/api/brochure/confirm',{headers:{Origin:'null','sec-fetch-site':'same-origin'}})),true);
assert.equal(api.brochureFormOrigin(new Request('https://tekoto.com/api/brochure/confirm',{headers:{'sec-fetch-site':'same-origin'}})),true);
assert.equal(api.brochureFormOrigin(new Request('https://tekoto.com/api/brochure/confirm',{headers:{Referer:'https://tekoto.com/brochure/confirm'}})),true);
assert.equal(api.brochureFormOrigin(new Request('https://tekoto.com/api/brochure/confirm',{headers:{Referer:'https://evil.invalid/', 'sec-fetch-site':'cross-site'}})),false);
const input={phone:'07700900123',name:'Preview Test',email:'preview@example.invalid',emailConfirm:'preview@example.invalid',consentVersion:api.consentVersion};
const request=(body=input,origin='https://tekoto.com')=>new Request('https://tekoto.com/api/brochure/request',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','cf-connecting-ip':'192.0.2.1'},body:JSON.stringify(body)});
assert.equal((await api.requestBrochure(request(input,'https://other.invalid'))).status,403);assert.equal(messages.length,0);
assert.equal((await api.requestBrochure(request({...input,emailConfirm:'different@example.invalid'}))).status,400);
assert.equal((await api.requestBrochure(request({...input,name:'Name\nBcc: bad'}))).status,400);
assert.equal((await api.requestBrochure(request({...input,phone:''}))).status,400);
assert.equal((await api.requestBrochure(request({...input,phone:'bad'}))).status,400);
let r=await api.requestBrochure(request());assert.equal(r.status,200);assert.equal((await r.json()).sent,true);assert.equal(messages.length,1);
assert.match(messages[0].subject,/Confirm/);assert.ok(!messages[0].body.includes('/download'));
assert.equal(JSON.parse(sql.prepare('SELECT selection_json FROM website_brochure_leads').get().selection_json).phone,'+447700900123');
const token=messages[0].body.match(/confirm\?t=([a-f0-9]{64})/)[1];const lead=await api.findLead(token);assert.equal(lead.verified_at,null);
assert.ok(!JSON.stringify(lead).includes(token));assert.equal((await api.requestBrochure(request())).status,429);assert.equal(messages.length,1);
// Klaviyo's single lead flow sends the brochure; the site itself sends only the confirmation email.
assert.equal((await api.confirmBrochure('bad')).ok,false);assert.equal((await api.confirmBrochure(token)).ok,true);assert.equal(messages.length,1);assert.ok(sql.prepare('SELECT brochure_sent_at FROM website_brochure_leads').get().brochure_sent_at>0);
assert.equal((await api.confirmBrochure(token)).ok,true);assert.equal(messages.length,1);


sql.prepare('UPDATE website_brochure_leads SET stopped_at=1 WHERE id=?').run(lead.id);assert.equal((await api.confirmBrochure(token)).ok,false);assert.equal(messages.length,1);
// A new explicit request gets a new link; expired links cannot confirm, and mail failure is never success.
sql.prepare('UPDATE website_brochure_leads SET last_attempt=0').run();r=await api.requestBrochure(request());assert.equal(r.status,200);assert.equal(await api.findLead(token),null);
const replacement=messages.at(-1).body.match(/confirm\?t=([a-f0-9]{64})/)[1];sql.prepare('UPDATE website_brochure_leads SET expires_at=1').run();assert.equal((await api.confirmBrochure(replacement)).ok,false);
failMail=true;sql.prepare('UPDATE website_brochure_leads SET last_attempt=0').run();assert.equal((await api.requestBrochure(request())).status,503);
const html=fs.readFileSync('lib/storefront.html','utf8');assert.match(html,/£2,000 Black Friday saving/);assert.match(html,/id="progress-fill"/);assert.match(html,/registration-number/);assert.match(html,/<button class="button" type="button" data-brochure/);
assert.ok(!html.includes('support-review'));assert.ok(!html.includes('http://127.0.0.1'));
assert.ok(fs.readFileSync('app/api/brochure/download/route.ts','utf8').includes('lead?.verified_at'));
console.log('PASS: double opt-in, no brochure before confirmation, hashed separated tokens, expiry/replacement, unsubscribe, idempotent brochure delivery, throttling and honest mail failure; exact approved design hooks retained. Fake mail only.');

const routeSource=(await transform(fs.readFileSync('app/api/brochure/confirm/route.ts','utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code;
let routeCalls=0;
const rc={module:{exports:{}},exports:{},Response,URL,brochureFormOrigin:api.brochureFormOrigin,confirmBrochure:async()=>{routeCalls++;return {ok:true,message:'Sent'}},findLead:async()=>({verified_at:1,brochure_sent_at:2})};vm.createContext(rc);vm.runInContext(routeSource,rc);
const formRequest=(headers={})=>new Request('https://tekoto.com/api/brochure/confirm',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','sec-fetch-site':'same-origin',...headers},body:'token='+('a'.repeat(64))});
let routeResult=await rc.module.exports.POST(formRequest());assert.equal(routeResult.status,303);assert.ok(routeResult.headers.get('location').includes('sent=1'));
routeResult=await rc.module.exports.POST(formRequest({Accept:'application/json'}));assert.equal(routeResult.status,200);assert.equal((await routeResult.json()).verified,true);
assert.equal((await rc.module.exports.POST(formRequest({Origin:'https://evil.invalid'}))).status,403);assert.equal(routeCalls,2);
console.log('PASS: actual confirmation route supports native fallback, JSON feedback, missing-Origin same-origin browsers, and rejects foreign origins.');

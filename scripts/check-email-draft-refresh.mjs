import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {transform} from 'esbuild';
async function load(file,bindings={}){
 const code=(await transform(fs.readFileSync(file,'utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code;
 const context={module:{exports:{}},exports:{},Date,AbortSignal,...bindings};
 vm.createContext(context);vm.runInContext(code,context);return context.module.exports;
}
const core=await load('lib/funnel-core.ts'),policy=await load('lib/communication-policy.ts');
const content=await load('lib/email-funnel-content.ts',core);
const saved=new Map(content.funnelEmails.map((email,index)=>['template:'+email.id,'Fixture'+index]));
// Old completed formatting markers must not skip the newly approved copy.
for(const email of content.funnelEmails)saved.set('template-refresh:2026-12-05:'+email.id,'old');
const database={prepare(query){return {async all(){return {results:[...saved].map(([id,provider_id])=>({id,provider_id}))}},bind(id,value){return {async run(){saved.set(id,value)}}}}}};
const env={TEKOTO_FUNNEL_MODE:'live',TEKOTO_KLAVIYO_API_KEY:'fixture-only'};
const calls=[],templates=new Map();let corrupt=false;
const stage=await load('lib/funnel-staging.ts',{...content,...policy,env,db:()=>database,fetch:async(url,options)=>{
 const route=new URL(url).pathname;
 assert.match(route,/^\/api\/templates\/Fixture\d+$/);assert.ok(['GET','PATCH'].includes(options.method));
 calls.push(options.method);
 if(options.method==='PATCH')templates.set(route,JSON.parse(options.body).data.attributes.html);
 let html=templates.get(route);
 // Simulate provider HTML normalization without changing visible copy.
 html=html.replace(/&#8217;/g,'’').replace(/&#163;/g,'£');
 if(corrupt)html=html.replace('Here&#39;s','Missing').replace('Here’s your Tekoto brochure.','Wrong saved text.');
 return {ok:true,json:async()=>({data:{attributes:{html,editor_type:'CODE'}}})};
}});
await assert.rejects(stage.stageEmailDrafts(),/Paused connection required/);assert.equal(calls.length,0);
env.TEKOTO_FUNNEL_MODE='paused';corrupt=true;
await assert.rejects(stage.stageEmailDrafts(),/Saved copy could not be verified/);
assert.ok(!saved.has('template-refresh:'+policy.COMMUNICATION_REVISION+':01-brochure'));
corrupt=false;
for(let index=0;index<16;index++)assert.match(await stage.stageEmailDrafts(),/still unsent/);
assert.match(await stage.stageEmailDrafts(),/all 16 saved templates/);
assert.equal([...saved.keys()].filter(id=>id.startsWith('template-refresh:'+policy.COMMUNICATION_REVISION+':')).length,16);
assert.equal(calls.filter(method=>method==='PATCH').length,17);
for(const email of content.funnelEmails){
 const html=content.emailHtml(email);assert.match(html,/<meta charset="utf-8">/);
 assert.ok(!/[\uFFFD]|â€|Â·/.test(html));
 if(email.owner!=='Cal.com')assert.equal((html.match(/>Unsubscribe<\/a>/g)||[]).length,1);
}
console.log('PASS: all 16 draft-only updates verified; stale markers cannot skip revised copy; corrupt read-back is retriable; live-mode update blocked; simulated provider calls limited to template PATCH/GET. No customer records, sends or automation changes.');

const reserved=content.funnelEmails.find(e=>e.id==='reservation-help');
assert.match(content.emailHtml(reserved),/for payment in event.payment_schedule/);
assert.match(content.emailHtml(reserved),/payment.first/);
assert.match(content.emailHtml(reserved,true),/FIRST PAYMENT/);
assert.ok(!content.funnelEmails.some(e=>e.paragraphs.some(p=>p.includes('Google Meet'))));

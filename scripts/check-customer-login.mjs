import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { transform } from 'esbuild';

const source=(await transform(fs.readFileSync('lib/customer-auth.ts','utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code;
async function check({paid=false,preview=false,existing=null,mailOk=true,configured=true,email='customer@fixture.invalid'}={}){
 const queries=[],requests=[],writes=[];
 const c={module:{exports:{}},exports:{},crypto,TextEncoder,Date,AbortSignal,console:{error(){}},
  env:configured?{TEKOTO_MAIL_WEBHOOK_URL:'https://fixture.invalid/mail',TEKOTO_MAIL_WEBHOOK_SECRET:'test-only'}:{},
  normalizeEmail:v=>String(v||'').trim().toLowerCase(),
  db:()=>({prepare:sql=>({bind:(...args)=>({first:async()=>{
   queries.push(sql);
   if(sql.includes('SELECT sent_at'))return existing;
   if(sql.includes('FROM live_queue_entries'))return paid?{found:1}:null;
   if(sql.includes('FROM checkout_attempts'))return preview?{found:1}:null;
   throw Error('Unexpected read');
  },run:async()=>{writes.push({sql,args});return {meta:{changes:1}};}})})}),
  fetch:async(url,options)=>{requests.push({url,body:JSON.parse(options.body)});return {ok:mailOk,text:async()=>mailOk?'sent':'rejected'};}};
 vm.createContext(c);vm.runInContext(source,c);
 const result=await c.module.exports.sendCustomerCode(email);
 return {result,queries,requests,writes};
}
const unpaid=await check();
assert.equal(unpaid.result,'accepted');assert.equal(unpaid.requests.length,0);assert.equal(unpaid.writes.length,0);
assert.match(unpaid.queries.join(' '),/JOIN checkout_attempts/);
const paid=await check({paid:true});
assert.equal(paid.result,'accepted');assert.equal(paid.requests.length,1);
assert.equal(paid.requests[0].body.recipient,'customer@fixture.invalid');
assert.match(paid.requests[0].body.code,/^\d{6}$/);
assert.ok(paid.writes.some(w=>w.sql.includes('INSERT INTO customer_login_challenges')));
assert.equal((await check({paid:true,existing:{sent_at:new Date().toISOString(),sends:1,window_started_at:new Date().toISOString()}})).requests.length,0);
assert.equal((await check({paid:true,configured:false})).result,'unavailable');
const failed=await check({paid:true,mailOk:false});assert.equal(failed.result,'unavailable');assert.ok(failed.writes.some(w=>w.sql.includes('DELETE FROM customer_login_challenges')));
assert.equal((await check({preview:true,email:'heartoidapp@gmail.com'})).requests.length,1);
const login=fs.readFileSync('app/my-tekoto/login.tsx','utf8');
assert.equal((login.match(/If you have an active account linked to a confirmed queue payment/g)||[]).length,2);
console.log('PASS: payment lookup gates customer codes; unpaid addresses receive no email; paid, owner-preview, throttle and sender-failure paths checked. No real emails sent.');

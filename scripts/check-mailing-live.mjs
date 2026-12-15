import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {transform} from 'esbuild';
const sql=new DatabaseSync(':memory:');for(const file of fs.readdirSync('drizzle').filter(f=>/^\d.*\.sql$/.test(f)).sort())sql.exec(fs.readFileSync('drizzle/'+file,'utf8'));
const database={prepare(q){let args=[];return{bind(...v){args=v;return this},async run(){return sql.prepare(q).run(...args)},async first(){return sql.prepare(q).get(...args)||null},async all(){return {results:sql.prepare(q).all(...args)}}}}};
async function load(file,bindings={}){const code=(await transform(fs.readFileSync(file,'utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code,c={module:{exports:{}},exports:{},Date,JSON,URL,Set,Map,Promise,...bindings};vm.createContext(c);vm.runInContext(code,c);return c.module.exports;}
const identity=await load('lib/contact-identity.ts');let receipts=false,fail=false;
const ledger=await load('lib/brochure-delivery.ts',{db:()=>database,...identity,digest:async s=>s,provider:async path=>{
 if(fail)throw Error('provider unavailable');if(path.startsWith('profiles?'))return {data:receipts?[{id:'Fixture'}]:[]};if(path==='metrics')return {data:[{id:'Received',attributes:{name:'Received Email'}}]};return {data:[{id:'receipt1',attributes:{datetime:'2026-12-06T20:23:00Z',event_properties:{'$message':'01M95TGHR38NW49NXEMPX3RTFJ'}}}],links:{next:null}};
}});
assert.equal(await ledger.priorBrochureDelivery('NEW@fixture.invalid'),null);
const claims=await Promise.all([ledger.claimWebsiteBrochure('N.e.w+source@gmail.com'),ledger.claimWebsiteBrochure('new@googlemail.com')]);assert.equal(claims.filter(Boolean).length,1);
await ledger.releaseWebsiteBrochure('new@gmail.com');assert.equal(await ledger.claimWebsiteBrochure('n.e.w+retry@gmail.com'),claims.find(Boolean));
await ledger.noteBrochureDelivery('new@gmail.com',1000,'website','fixture');assert.equal(await ledger.priorBrochureDelivery('n.e.w+again@googlemail.com'),1000);assert.equal(await ledger.claimWebsiteBrochure('new@gmail.com'),null);
receipts=true;assert.equal(await ledger.priorBrochureDelivery('meta@fixture.invalid'),Date.parse('2026-12-06T20:23:00Z'));assert.equal(await ledger.claimWebsiteBrochure('meta@fixture.invalid'),null);
fail=true;await assert.rejects(()=>ledger.priorBrochureDelivery('other@fixture.invalid'),/unavailable/);assert.equal(sql.prepare('SELECT COUNT(*) n FROM brochure_mailboxes WHERE mailbox=?').get('other@fixture.invalid').n,0);
assert.equal(ledger.isOpeningReceipt({'$flow':'XgKjbZ'}),true);assert.equal(ledger.isOpeningReceipt({'$message':'unrelated'}),false);
console.log('PASS: concurrent website claims; stable retry delivery keys; Gmail aliases collapse; real opening receipt prevents website resend; failed history lookup does not claim or send; no unrelated email treated as brochure. Fixture contacts only.');

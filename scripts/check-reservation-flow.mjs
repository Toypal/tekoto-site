import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {transform} from 'esbuild';
const require=createRequire(import.meta.url),R=require('../lib/reservation-core.cjs'),Fit=require('../lib/reservation-fit.cjs'),reference=JSON.parse(fs.readFileSync('lib/reservation-fit-reference.json'));
const sql=new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE checkout_attempts(id TEXT PRIMARY KEY,customer_name TEXT,customer_email TEXT,selection_json TEXT,customer_phone TEXT);CREATE TABLE live_queue_entries(queue_number INTEGER PRIMARY KEY,attempt_id TEXT,paid_at TEXT,provider TEXT DEFAULT 'stripe',provider_payment_id TEXT DEFAULT 'pi_fixture');CREATE TABLE live_queue_admin(queue_number INTEGER PRIMARY KEY,refund_status TEXT,refund_requested_at TEXT);CREATE TABLE queue_confirmation_emails(queue_number INTEGER PRIMARY KEY,reference TEXT,recipient TEXT,status TEXT,updated_at TEXT);`);
sql.exec(fs.readFileSync('drizzle/0014_fluffy_night_nurse.sql','utf8'));
const database={prepare(query){let args=[];return {bind(...v){args=v;return this},async run(){const r=sql.prepare(query).run(...args);return {meta:{changes:Number(r.changes)}}},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}}}}};
const mails=new Map();
const queueMail=async(id,q,email,subject,body)=>{mails.set(id,{email,subject,body});return true;};
async function mod(file,extra={}){const code=(await transform(fs.readFileSync(file,'utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code;const c={module:{exports:{}},exports:{},safeFunnelSignal:async()=>false,R,crypto,Date,TextEncoder,URL,URLSearchParams,Request,Response,AbortSignal,console,db:()=>database,queueMail,...extra};vm.createContext(c);vm.runInContext(code,c);return c.module.exports;}
const catalogue=JSON.parse(fs.readFileSync('public/product-catalogue.json')),extras={...await mod('lib/extras-core.ts',{catalogue}),catalogue};
const terms=await mod('lib/product-agreement.ts');
const a=await mod('lib/reservation-account.ts',{...terms,ensureReservationAccess:async()=>true,standardSpec:'Real two-module specification',drawingBasis:'Drawing specification',textHash:async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex')});
const offer=await mod('lib/reservation-offer.ts',{Fit,reference});
const timestamp=Date.now()-3600000,at=new Date(timestamp).toISOString();
assert.equal(R.schedule('batch',timestamp).reduce((n,s)=>n+s.amount,0),799500);
assert.equal(R.deadline(Date.parse('2027-03-27T22:00:00Z'),1),'2027-03-28T22:59:59.999Z');
assert.equal(R.deadline(Date.parse('2027-10-30T22:00:00Z'),1),'2027-10-31T23:59:59.999Z');
const sourceRow=reference.rows.find(x=>x.verdict==='Fits');const good={...sourceRow,years:String(sourceRow.yearFrom)};assert.ok(offer.fitReservation(good));assert.equal(offer.fitReservation({...good,id:'forged'}),null);
assert.equal(offer.fitReservation(reference.rows.find(x=>x.verdict==='Does not fit')),null);
const measured=Fit.evaluate({make:'Example',model:'Unknown',year:2024,measurements:{doorHeight:1800,doorWidth:1400,archGap:1400,loadLength:3000}},reference.rows);assert.ok(offer.fitReservation(measured.row));
for(const [q,version] of [[13,R.VERSION],[14,'legacy']]){sql.prepare('INSERT INTO checkout_attempts(id,customer_name,customer_email,selection_json) VALUES(?,?,?,?)').run('attempt-'+q,'Test Customer','customer@example.invalid',JSON.stringify({reservationOfferVersion:version,van:good,queueTermsSnapshot:R.terms()}));sql.prepare('INSERT INTO live_queue_entries(queue_number,attempt_id,paid_at) VALUES(?,?,?)').run(q,'attempt-'+q,at);}
await a.ensureAccount(13,'attempt-13');await a.ensureAccount(14,'attempt-14');assert.equal(await a.account(14),null);assert.equal(await a.account(13,'someone@example.invalid'),null);
const original=await a.account(13);await a.ensureAccount(13,'attempt-13');assert.equal((await a.account(13)).state_json,original.state_json);
assert.ok(original.state.contract.includes('£1,500'));assert.ok(!original.state.contract.includes('45%'));assert.ok(original.state.contract.includes('14 days'));
assert.match(original.state.contract,/price is fixed and will not increase/);assert.match(original.state.contract,/revise your delivery window or cancel the order and refund/);assert.doesNotMatch(original.state.contract,/Your offer states|You may challenge|Optional cancellation notice|or later rejection|without your agreement/);assert.match(original.state.contract,/receive valid evidence/);
const oldUnsigned={...original.state,contract:'Old unsigned offer',contractHash:'old'};await a.saveAccount(original,oldUnsigned);const refreshed=await a.account(13);assert.equal(refreshed.state.contract,original.state.contract);assert.equal(refreshed.state.contractHash,original.state.contractHash);
const preserved={...refreshed.state,contract:'Previously accepted terms',contractHash:'accepted-hash',acceptedAt:at};await a.saveAccount(refreshed,preserved);assert.equal((await a.account(13)).state.contract,'Previously accepted terms');await a.saveAccount(await a.account(13),original.state);
assert.equal(a.progress(original.state,[],timestamp).next.amount,150000);assert.equal(a.progress(original.state,[],Date.parse(original.state.schedule[1].dueAt)+1).missed,true);
let calls=[],sessions=new Map(),paypalOrders=new Map(),paymentAPI,failNextProvider=false;
async function fakeFetch(url,options={}){
 calls.push({url,method:options.method||'GET',key:options.headers?.['Idempotency-Key']||options.headers?.['PayPal-Request-Id']});
 if(url==='https://api.stripe.com/v1/checkout/sessions/'){
  if(failNextProvider){failNextProvider=false;throw Error('Fixture provider outage');}
  const key=options.headers['Idempotency-Key'];let s=sessions.get(key);if(!s){const body=new URLSearchParams(options.body);s={id:'cs_live_'+key,client_reference_id:body.get('client_reference_id'),amount_total:Number(body.get('line_items[0][price_data][unit_amount]')),currency:'gbp',payment_status:'unpaid',status:'open',url:'https://checkout.stripe.com/c/pay/'+key};sessions.set(key,s);}return Response.json(s);
 }
 if(url.startsWith('https://api.stripe.com/v1/checkout/sessions/'))return Response.json([...sessions.values()].find(s=>url.endsWith(s.id)));
 if(url==='https://api-m.paypal.com/v2/checkout/orders/'){
  const key=options.headers['PayPal-Request-Id'];let order=paypalOrders.get(key);if(!order){const payload=JSON.parse(options.body);order={id:'PP-'+key,status:'CREATED',purchase_units:payload.purchase_units,links:[{rel:'approve',href:'https://www.paypal.com/checkoutnow?token='+key}]};paypalOrders.set(key,order);}return Response.json(order);
 }
 const order=[...paypalOrders.values()].find(o=>url.includes(o.id));if(order){if(url.endsWith('/capture')){order.status='COMPLETED';order.purchase_units[0].payments={captures:[{id:'capture-'+order.id,status:'COMPLETED',amount:order.purchase_units[0].amount,create_time:new Date().toISOString()}]};}return Response.json(order);}
 throw Error('Unexpected provider request '+url);
}
paymentAPI=await mod('lib/reservation-payment.ts',{...a,...extras,cancellationNotice:terms.cancellationNotice,env:{STRIPE_LIVE_SECRET_KEY:'fixture'},paypalLiveToken:async()=>'fixture',fetch:fakeFetch});
const input={stage:'order',agree:true,fit:true,contractHash:original.state.contractHash};
await assert.rejects(()=>paymentAPI.startReservationPayment(13,'wrong@example.invalid','stripe',input,'https://tekoto.com'));
await assert.rejects(()=>paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',{...input,contractHash:'changed'},'https://tekoto.com'));assert.equal(calls.length,0);
await assert.rejects(()=>paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',{...input,stage:'production'},'https://tekoto.com'),/first product payment/);assert.equal(calls.length,0);
const url=await paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',input,'https://tekoto.com');assert.match(url,/checkout.stripe.com/);
assert.equal(await paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',input,'https://tekoto.com'),url);assert.equal(sessions.size,1);
await assert.rejects(()=>paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',{...input,stage:'handover',agree:false,fit:false},'https://tekoto.com'),/first product payment/);
assert.ok(mails.get('reservation-13-accepted').body.includes('CANCELLATION FORM (OPTIONAL)'));
await assert.rejects(()=>paymentAPI.startReservationPayment(13,'customer@example.invalid','paypal',input,'https://tekoto.com'));
const payment=(await a.payments(13))[0],session=[...sessions.values()][0];session.payment_status='paid';session.status='complete';session.payment_intent='pi_verified';
await assert.rejects(()=>paymentAPI.recordReservationPayment({...session,amount_total:9900}));assert.equal((await a.payments(13))[0].status,'open');
assert.equal(await paymentAPI.reconcileReservationPayment(13,payment.id,session.id),false); // browser return cannot fabricate payment time
await paymentAPI.recordReservationPayment(session,timestamp+60000);await paymentAPI.recordReservationPayment(session,timestamp+120000);assert.equal((await a.payments(13))[0].paid_at,new Date(timestamp+60000).toISOString());assert.equal(a.progress(original.state,await a.payments(13)).next.amount,199875);
assert.ok(mails.get('reservation-13-order-receipt').body.includes('£1,998.75'));
await assert.rejects(()=>paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',input,'https://tekoto.com'),/already confirmed/);
assert.equal(paymentAPI.payable(original.state,await a.payments(13),false,Date.now(),'handover').id,'handover');
assert.equal(paymentAPI.payable(original.state,await a.payments(13),false,Date.now(),'shipment').id,'shipment');
const paidSoFar=await a.payments(13);assert.throws(()=>paymentAPI.payable(original.state,paidSoFar,false,Date.now(),'forged'));
const nextInput={...input,stage:'production',agree:false,fit:false,contractHash:''};await paymentAPI.startReservationPayment(13,'customer@example.invalid','paypal',nextInput,'https://tekoto.com');const pp=(await a.payments(13)).find(p=>p.provider==='paypal'),order=[...paypalOrders.values()][0];order.status='APPROVED';
await assert.rejects(()=>paymentAPI.reconcileReservationPayment(13,pp.id,undefined,'wrong'));
assert.equal(await paymentAPI.reconcileReservationPayment(13,pp.id,undefined,order.id),true);assert.equal(a.progress(original.state,await a.payments(13)).next.amount,279825);
assert.equal(await paymentAPI.reconcileReservationPayment(13,pp.id,undefined,order.id),true);assert.equal(calls.filter(c=>c.url.endsWith('/capture')).length,1);
await assert.rejects(()=>paymentAPI.reconcileReservationPayment(14,pp.id,undefined,order.id));
await paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',{...input,stage:'handover',agree:false,fit:false,contractHash:''},'https://tekoto.com');
const earlyCheckout=[...sessions.values()].find(s=>s.client_reference_id.includes(':handover:'));assert.equal(earlyCheckout.amount_total,159900);earlyCheckout.payment_status='paid';earlyCheckout.status='complete';earlyCheckout.payment_intent='pi_early_final';await paymentAPI.recordReservationPayment(earlyCheckout,Date.now());assert.equal(a.progress(original.state,await a.payments(13)).next.id,'shipment');
await assert.rejects(()=>paymentAPI.startReservationPayment(13,'customer@example.invalid','stripe',{...input,stage:'handover'},'https://tekoto.com'),/already confirmed/);
await a.reservationReceipt(13,'attempt-13','customer@example.invalid');assert.ok(mails.get('reservation-v3-confirmation-13').body.includes('£1,500'));assert.ok(mails.get('reservation-v3-confirmation-13').body.includes('RESERVATION TERMS'));
assert.throws(()=>paymentAPI.payable(original.state,[],true));assert.throws(()=>paymentAPI.payable(original.state,[],false,Date.parse(original.state.schedule[1].dueAt)+1));
console.log('PASS: canonical and measured fits, legacy isolation, fixed UK dates across DST, £99 credited once, immutable account, owned account boundaries, accepted contract, exact Stripe/PayPal amounts, provider reuse and duplicate capture protection, signed-event authority, receipts, late/refund holds. Fake providers and fake email only.');
// Extras are priced on the server, spread exactly once, and retained in verified receipts.
const seed=async q=>{sql.prepare('INSERT INTO checkout_attempts(id,customer_name,customer_email,selection_json) VALUES(?,?,?,?)').run('attempt-'+q,'Extras Customer','extras@example.invalid',JSON.stringify({reservationOfferVersion:R.VERSION,van:good,queueTermsSnapshot:R.terms()}));sql.prepare('INSERT INTO live_queue_entries(queue_number,attempt_id,paid_at) VALUES(?,?,?)').run(q,'attempt-'+q,at);await a.ensureAccount(q,'attempt-'+q);return a.account(q);};
const e=await seed(21),extraInput={...input,contractHash:e.state.contractHash,revision:e.revision,catalogueVersion:catalogue.version,extras:['solar-100','power-station']};
for(const ids of [['covers'],['forged'],['solar-100','solar-200'],['audio','audio']])await assert.rejects(()=>paymentAPI.startReservationPayment(21,'extras@example.invalid','stripe',{...extraInput,extras:ids},'https://tekoto.com'));
await assert.rejects(()=>paymentAPI.startReservationPayment(21,'extras@example.invalid','stripe',{...extraInput,revision:-1},'https://tekoto.com'),/account changed/);
await assert.rejects(()=>paymentAPI.startReservationPayment(21,'extras@example.invalid','stripe',{...extraInput,catalogueVersion:'old'},'https://tekoto.com'),/catalogue has changed/);
const expected=extras.quoteExtras(e.state.schedule,['reservation'],[],extraInput.extras);assert.equal(expected.addedTotal,116520);assert.equal(expected.schedule[1].amount,173304);assert.equal(expected.schedule.reduce((sum,x)=>sum+x.amount,0),916020);assert.equal(expected.allocations.reduce((sum,x)=>sum+x.amount,0),116520);
await paymentAPI.startReservationPayment(21,'extras@example.invalid','stripe',extraInput,'https://tekoto.com');
const revised=await a.account(21);assert.equal(revised.state.contract,e.state.contract);assert.equal(revised.state.contractHash,e.state.contractHash);assert.equal(revised.state.extraPlans.length,1);assert.equal(revised.state.schedule[1].amount,173304);
for(let i=0;i<e.state.schedule.length;i++)assert.equal(revised.state.schedule[i].dueAt,e.state.schedule[i].dueAt);
const extraPay=(await a.payments(21))[0],extraSession=[...sessions.values()].find(s=>s.client_reference_id.includes('tekoto-reservation:21:'));assert.equal(extraSession.amount_total,173304);assert.equal(extras.savedPayment(extraPay.request_json,extraPay.amount).pricing.extrasAmount,23304);
await paymentAPI.startReservationPayment(21,'extras@example.invalid','stripe',extraInput,'https://tekoto.com');assert.equal((await a.account(21)).state.extraPlans.length,1);
await assert.rejects(()=>paymentAPI.startReservationPayment(21,'extras@example.invalid','stripe',{...extraInput,extras:['audio']},'https://tekoto.com'),/already saved/);
extraSession.payment_status='paid';extraSession.status='complete';extraSession.payment_intent='pi_extras_first';await paymentAPI.recordReservationPayment(extraSession);
assert.match(mails.get('reservation-21-order-receipt').body,/£233.04|Portable power station/);
const afterFirst=await a.account(21),secondInput={stage:'production',agree:false,fit:false,contractHash:'',revision:afterFirst.revision,catalogueVersion:catalogue.version,extras:[]};
const beforeBlockedCalls=calls.length;
for(const laterStage of ['production','shipment','handover'])await assert.rejects(()=>paymentAPI.startReservationPayment(21,'extras@example.invalid','paypal',{...secondInput,stage:laterStage,extras:['audio']},'https://tekoto.com'),/only be chosen with your first product payment/);
assert.equal(calls.length,beforeBlockedCalls);assert.equal((await a.account(21)).state.extraPlans.length,1);assert.deepEqual((await a.account(21)).state.schedule,afterFirst.state.schedule);
await paymentAPI.startReservationPayment(21,'extras@example.invalid','paypal',secondInput,'https://tekoto.com');
const unchanged=await a.account(21);assert.equal(unchanged.state.schedule[1].amount,173304);assert.equal(unchanged.state.schedule[2].amount,229005);assert.equal(unchanged.state.schedule.reduce((sum,x)=>sum+x.amount,0),916020);
const extraPP=(await a.payments(21)).find(p=>p.provider==='paypal'),extraPPOrder=[...paypalOrders.values()].find(o=>o.id===extraPP.provider_reference);assert.equal(extraPPOrder.purchase_units[0].amount.value,(extraPP.amount/100).toFixed(2));assert.equal(extraPP.amount,229005);
await assert.rejects(()=>paymentAPI.startReservationPayment(21,'extras@example.invalid','stripe',{...secondInput,stage:'shipment'},'https://tekoto.com'),/open instalment/);
extraPPOrder.status='APPROVED';await paymentAPI.reconcileReservationPayment(21,extraPP.id,undefined,extraPPOrder.id);assert.match(mails.get('reservation-21-production-receipt').body,/Portable power station/);
const raceAccount=await seed(22),raceInput={...input,contractHash:raceAccount.state.contractHash,revision:raceAccount.revision,catalogueVersion:catalogue.version};
const raced=await Promise.allSettled([paymentAPI.startReservationPayment(22,'extras@example.invalid','stripe',{...raceInput,extras:['audio']},'https://tekoto.com'),paymentAPI.startReservationPayment(22,'extras@example.invalid','paypal',{...raceInput,extras:['battery']},'https://tekoto.com')]);assert.equal(raced.filter(r=>r.status==='fulfilled').length,1);assert.equal((await a.account(22)).state.extraPlans.length,1);assert.equal((await a.payments(22)).length,1);
const expiredAccount=await seed(23),expiredInput={...input,contractHash:expiredAccount.state.contractHash,revision:expiredAccount.revision,catalogueVersion:catalogue.version,extras:['audio']};
await paymentAPI.startReservationPayment(23,'extras@example.invalid','stripe',expiredInput,'https://tekoto.com');const expiredSession=[...sessions.values()].find(s=>s.client_reference_id.includes('tekoto-reservation:23:'));expiredSession.status='expired';
await paymentAPI.startReservationPayment(23,'extras@example.invalid','stripe',{...expiredInput,extras:[]},'https://tekoto.com');const replacement=[...sessions.values()].find(s=>s.client_reference_id.includes('tekoto-reservation:23:')&&s.status==='open');assert.notEqual(replacement.id,expiredSession.id);replacement.payment_status='paid';replacement.status='complete';replacement.payment_intent='pi_replacement';await paymentAPI.recordReservationPayment(replacement);const restored=await a.account(23);assert.equal(restored.state.extraPlans.length,1);assert.ok(restored.state.extraPlans[0].confirmedAt);assert.ok(restored.state.extraPlans[0].paymentId);assert.equal(restored.state.schedule.reduce((sum,x)=>sum+x.amount,0),842181);
const failureAccount=await seed(24),failureInput={...input,contractHash:failureAccount.state.contractHash,revision:failureAccount.revision,catalogueVersion:catalogue.version,extras:['battery']};failNextProvider=true;await assert.rejects(()=>paymentAPI.startReservationPayment(24,'extras@example.invalid','stripe',failureInput,'https://tekoto.com'),/provider outage/);await paymentAPI.startReservationPayment(24,'extras@example.invalid','stripe',{...failureInput,extras:[]},'https://tekoto.com');assert.equal((await a.account(24)).state.extraPlans.length,1);assert.equal((await a.payments(24)).length,1);
assert.throws(()=>extras.savedPayment(JSON.stringify({providerPayload:{},pricing:{baseAmount:1,extrasAmount:2}}),99));
console.log('PASS: brochure catalogue prices, unpriced/forged/duplicate rejection, exact penny allocation, unchanged paid stages/deadlines/contracts, revised Stripe and PayPal amounts, saved extras, retries, receipt detail, and concurrent checkout protection.');

const {renderToStaticMarkup}=await import('react-dom/server');
const uiCode=(await transform(fs.readFileSync('app/my-tekoto/reservation-card.tsx','utf8'),{loader:'tsx',format:'cjs',jsx:'automatic'})).code;
const packageCode=(await transform(fs.readFileSync('app/my-tekoto/standard-package.tsx','utf8'),{loader:'tsx',format:'cjs',jsx:'automatic'})).code;
const extrasCode=(await transform(fs.readFileSync('app/my-tekoto/extras.tsx','utf8'),{loader:'tsx',format:'cjs',jsx:'automatic'})).code;const extrasUI={module:{exports:{}},exports:{},require:k=>k.includes('extras-core')?extras:k.includes('reservation-account')?a:require(k)};vm.createContext(extrasUI);vm.runInContext(extrasCode,extrasUI);
const packageUI={module:{exports:{}},exports:{},require:k=>k.includes('extras-core')?extras:k.endsWith('.css')?{}:k.endsWith('standard-package.json')?JSON.parse(fs.readFileSync('public/standard-package.json','utf8')):require(k)};vm.createContext(packageUI);vm.runInContext(packageCode,packageUI);
const stageCode=(await transform(fs.readFileSync('app/my-tekoto/stage-payment.tsx','utf8'),{loader:'tsx',format:'cjs',jsx:'automatic'})).code;const stageUI={module:{exports:{}},exports:{},require:k=>k==='./extras'?extrasUI.module.exports:k.includes('extras-core')?extras:require(k)};vm.createContext(stageUI);vm.runInContext(stageCode,stageUI);
const ui={module:{exports:{}},exports:{},Date,console,require:k=>k.endsWith('.css')?{}:k==='./extras'?extrasUI.module.exports:k==='./standard-package'?packageUI.module.exports:k==='./stage-payment'?stageUI.module.exports:k.includes('reservation-account')?a:require(k)};vm.createContext(ui);vm.runInContext(uiCode,ui);
const {ReservationView}=ui.module.exports;
const markup=renderToStaticMarkup(ReservationView({a:original,paid:[]}));
for(const asset of markup.matchAll(/src="([^"]+)"/g)){assert.ok(fs.existsSync('public'+asset[1]),'Missing customer account asset '+asset[1]);}
assert.equal((markup.match(/class="extras-catalogue/g)||[]).length,1);assert.ok(markup.includes('Review your payment'));assert.ok(markup.includes('Living &amp; sleeping module'));assert.ok(markup.includes('Kitchen &amp; shower module'));assert.ok(markup.includes('£99'));assert.doesNotMatch(renderToStaticMarkup(packageUI.module.exports.StandardPackage()),/extras|upgrades|stove|gas|cooker/i);assert.ok(markup.indexOf('Review your payment')<markup.indexOf('Pay securely with'));assert.equal((markup.match(/class="reservation-pay-stage/g)||[]).length,4);assert.match(markup,/Pay early/);
assert.ok(markup.includes('£1,500'));assert.ok(markup.includes('/api/reservation/payment'));assert.ok(!markup.includes('45%'));assert.doesNotMatch(markup,/YOUR NEXT PAYMENT|Day 3 from your|Every due date starts/);assert.match(markup,/NEXT PAYMENT/);assert.match(markup,/reservation-payment-dialog/);assert.match(markup,/No later than /);assert.equal((markup.match(/name="fit"/g)||[]).length,1);assert.equal((markup.match(/name="agree"/g)||[]).length,1);assert.match(markup,/Your complete payment schedule/);assert.match(markup,/You are paying only £1,500 now/);assert.ok(markup.indexOf('Your complete payment schedule')<markup.indexOf('name="agree"'));
const acceptedMarkup=renderToStaticMarkup(ReservationView({a:{...original,state:{...original.state,acceptedAt:at}},paid:[{id:'first',stage:'order',amount:150000,status:'paid',paid_at:at,provider_payment_id:'fixture',provider:'stripe'}]}));assert.doesNotMatch(acceptedMarkup,/name="fit"|name="agree"|Your complete payment schedule|Choose your extras|extra-option/);assert.match(acceptedMarkup,/Pay now · /);assert.ok(markup.includes('25%'));assert.ok(markup.includes('35%'));
const savedExtrasMarkup=renderToStaticMarkup(ReservationView({a:await a.account(21),paid:await a.payments(21)}));assert.match(savedExtrasMarkup,/Your chosen extras|Portable power station/);assert.doesNotMatch(savedExtrasMarkup,/Choose your extras|extra-option|name="extras"/);
const futurePaid={id:'early',queue_number:13,stage:'handover',provider:'stripe',amount:159900,status:'paid',paid_at:at,provider_payment_id:'pi_early'};
const earlyMarkup=renderToStaticMarkup(ReservationView({a:original,paid:[futurePaid]}));assert.match(earlyMarkup,/First 20% · next payment/);assert.match(earlyMarkup,/Final 20% · paid/);assert.equal((earlyMarkup.match(/class="reservation-pay-stage/g)||[]).length,3);
const held=renderToStaticMarkup(ReservationView({a:original,paid:[],hold:true}));assert.ok(!held.includes('action="/api/reservation/payment"'));
const preview=renderToStaticMarkup(ReservationView({a:original,paid:[],preview:true}));assert.ok(!preview.includes('action="/api/reservation/payment"'));
fs.mkdirSync('/tmp/tekoto-account-review',{recursive:true});
const css=fs.readFileSync('app/my-tekoto/portal.css')+'\n'+fs.readFileSync('app/my-tekoto/reservation.css')+'\n'+fs.readFileSync('app/my-tekoto/standard-package.css');
fs.writeFileSync('/tmp/tekoto-account-review/index.html','<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Tekoto customer account review</title><style>body{margin:0}'+css+'</style></head><body><main class="portal-page"><header class="portal-header"><a class="portal-brand">Tekoto</a><span>Customer account · design review</span></header>'+markup+'</main></body></html>');
fs.cpSync('public/storefront/assets/payments','/tmp/tekoto-account-review/storefront/assets/payments',{recursive:true});fs.mkdirSync('/tmp/tekoto-account-review/images',{recursive:true});for(const module of JSON.parse(fs.readFileSync('public/standard-package.json')).modules){const dest='/tmp/tekoto-account-review'+module.image;fs.mkdirSync(dest.slice(0,dest.lastIndexOf('/')),{recursive:true});fs.copyFileSync('public'+module.image,dest)}fs.cpSync('public/images/catalogue','/tmp/tekoto-account-review/images/catalogue',{recursive:true});fs.copyFileSync('public/images/system-dimensions.webp','/tmp/tekoto-account-review/images/system-dimensions.webp');
console.log('PASS: customer account rendered, current amounts and controls, processing hold, and non-payable owner preview.');

// Black Friday deadline, seven-day hold and immutable accepted legacy schedules.
const dec31=Date.parse('2027-01-31T23:58:00Z'),jan1=Date.parse('2027-02-01T00:00:00Z');
assert.equal(R.offer('batch',dec31).total,799500);
assert.equal(R.offer('batch',jan1).total,999500);
assert.equal(R.schedule('batch',dec31)[1].dueAt,'2027-02-07T23:59:59.999Z');
assert.equal(R.schedule('batch',dec31)[1].amount,150000);
assert.equal(R.schedule('batch',jan1).reduce((sum,s)=>sum+s.amount,0),999500);
assert.equal(R.schedule('batch',jan1)[1].amount,190000);
for(const q of [41,42]){
 sql.prepare('INSERT INTO checkout_attempts(id,customer_name,customer_email,selection_json) VALUES(?,?,?,?)').run('legacy-week-'+q,'Legacy Customer','legacy'+q+'@fixture.invalid',JSON.stringify({reservationOfferVersion:R.LEGACY_VERSION}));
 sql.prepare('INSERT INTO live_queue_entries(queue_number,attempt_id,paid_at) VALUES(?,?,?)').run(q,'legacy-week-'+q,at);
 await a.ensureAccount(q,'legacy-week-'+q);
}
const signedLegacy=JSON.parse(sql.prepare('SELECT state_json FROM reservation_accounts WHERE queue_number=42').get().state_json);
signedLegacy.acceptedAt=at;signedLegacy.contract='Existing signed agreement';signedLegacy.contractHash='existing-hash';
sql.prepare('UPDATE reservation_accounts SET state_json=? WHERE queue_number=42').run(JSON.stringify(signedLegacy));
assert.equal((await a.account(41)).state.schedule[1].dueAt,R.deadline(timestamp,7));
assert.equal((await a.account(42)).state.schedule[1].dueAt,R.deadline(timestamp,3));
assert.equal((await a.account(42)).state.contractHash,'existing-hash');
const personalised=await a.reservationEmailPayload(21),savedState=(await a.account(21)).state;
assert.equal(personalised.payment_schedule[0].amount_pence,savedState.schedule[1].amount);
assert.equal(personalised.payment_schedule[0].due_at,savedState.schedule[1].dueAt);
assert.equal(personalised.payment_schedule[0].first,true);
assert.equal(personalised.payment_schedule.length,4);
console.log('PASS: Black Friday reservation cutoff, 31 January to 7 February hold, standard pricing after cutoff, unsigned legacy extension, accepted agreement preservation and actual extras-adjusted email schedule.');

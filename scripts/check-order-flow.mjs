import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { transform } from 'esbuild';
async function moduleFile(file,extra={}){const code=(await transform(fs.readFileSync(file,'utf8').replace(/^import .*;$/gm,''),{loader:'ts',format:'cjs'})).code;const c={exports:{},safeFunnelSignal:async()=>false,module:{exports:{}},Date,crypto,TextEncoder,AbortSignal,console,...extra};vm.createContext(c);vm.runInContext(code,c);return c.module.exports;}
const dates=await moduleFile('lib/order-schedule.ts');
assert.equal(dates.validDay('2026-02-30'),false);
assert.equal(dates.workingDays('2026-12-24',3,['2026-12-25','2026-12-28']),'2026-12-31');
assert.equal(dates.workingDays('2027-01-04',-3,['2027-01-01']),'2026-12-29');
const amounts=dates.instalments(799500);assert.deepEqual(JSON.parse(JSON.stringify(amounts)),{first:349875,second:359775,final:79950});assert.equal(amounts.first+amounts.second+amounts.final+9900,799500);
const schedule=dates.supplierSchedule('2026-11-17','2026-11-20',['2026-12-25','2026-12-28','2027-01-01']);
assert.equal(schedule.supplierDepositDeadline,'2026-11-20');assert.equal(schedule.supplierBalanceDue,'2027-01-04');assert.equal(schedule.secondCustomerDue,'2026-12-29');
const rollingSchedule=dates.supplierSchedule('2026-11-17','2026-11-20',[],true);
assert.equal(rollingSchedule.estimatedUkArrival,dates.shiftDays('2026-11-20',90));
assert.notEqual(schedule.estimatedUkArrival,rollingSchedule.estimatedUkArrival);
const workflow=await moduleFile('lib/order-workflow.ts',{instalments:dates.instalments});
const s={offerAt:'now',contractHash:'v1',acceptedAt:'now',acceptedHash:'v1',totalPence:799500};
assert.equal(workflow.payableStage({}),null);assert.equal(workflow.payableStage({...s,acceptedHash:'old'}),null);assert.equal(workflow.payableStage(s),'first');
assert.equal(workflow.payableStage({...s,firstPaid:'now'}),null);
assert.equal(workflow.payableStage({...s,firstPaid:'now',supplierDepositPaid:'now',inspectionAt:'now',secondCustomerDue:'2027-01-01'}),'second');
assert.equal(workflow.payableStage({...s,firstPaid:'now',secondPaid:'now',supplierBalancePaid:'now',shippedAt:'now'}),null);
assert.equal(workflow.payableStage({...s,firstPaid:'now',secondPaid:'now',supplierBalancePaid:'now',shippedAt:'now',clearanceAt:'now'}),'final');
assert.equal(workflow.payableStage({...s,firstPaid:'now',secondPaid:'now',finalPaid:'now',supplierBalancePaid:'now',shippedAt:'now',clearanceAt:'now'}),null);
const checkout=fs.readFileSync('app/api/checkout/start/route.ts','utf8');assert.match(checkout,/queueTermsSnapshot/);assert.match(checkout,/stock\?stockQueueTerms:queueContractText/);assert.match(checkout,/await textHash\(terms\)/);assert.doesNotMatch(checkout,/\.slice\(0, 10000\)/);
assert.doesNotMatch(fs.readFileSync('app/my-tekoto/fit-review.tsx','utf8'),/type="number"|name="heightSetting"/);
assert.match(fs.readFileSync('lib/customer-confirmation.ts','utf8'),/selected.queueTermsSnapshot/);
assert.match(fs.readFileSync('app/api/admin/order/route.ts','utf8'),/readyTerms\(settings,quote.delivery,quote.addressPromised\)/);
assert.match(fs.readFileSync('app/api/customer/order/route.ts','utf8'),/existing\?\.id.startsWith\('cs_'\)/);
const mail=fs.readFileSync('notes/tekoto-mail-webhook.gs','utf8');assert.match(mail,/LockService/);assert.doesNotMatch(mail,/We will call|Your TekoTo/);
console.log('PASS: 45/45/10 amounts, queue credit, 3-working-day buffer across weekends and bank holidays, actual supplier start, final-payment double gate, immutable terms capture, no measurement uploads, and sender deduplication. No real money or emails.');

// Execute the real route handlers against isolated in-memory provider/database fixtures.
let state={},revision=-1;const mails=[],requests=[];
const getOrder=async()=>({state:structuredClone(state),revision});
const saveOrder=async(q,next,expected)=>{assert.equal(expected,revision);state=structuredClone(next);revision++;};
const customer={customer_email:'fixture@example.invalid',selection_json:JSON.stringify({queueTermsVersion:'2026-11-19-freight-v1',delivery:'delivery',finish:'white',selected:[],specificationVersion:'tekoto-standard-2026-11-03',promoCode:'TEKOTO2000'}),promo_code:'TEKOTO2000',promo_discount_pence:200000,refund_status:null};
const reference=JSON.parse(fs.readFileSync('public/van-dimension-reference.json','utf8'));
const fitHelpers=await moduleFile('lib/fit-confirmation.ts',{reference});
const freight=await moduleFile('lib/product-agreement.ts');
const offers=await moduleFile('lib/standard-offer.ts',{reference,...dates,...freight});
let settings={revision:'fixture',drawing_version:reference.version,collection_point:'Fixture collection depot, Example Road, S65 3SH',returns_address:'Fixture return depot',return_estimate:'Fixture cost estimate'};
const common={isReservation:s=>s.reservationOfferVersion==='tekoto-reservation-2026-12-03-v3',...freight,...offers,readSharedOffer:async()=>settings,Request,Response,URL,URLSearchParams,FormData,structuredClone,reference,...fitHelpers,
 owner:async()=>({email:'owner@example.invalid'}),customerEmail:async()=>customer.customer_email,csrfOkay:()=>true,audit:async()=>{},
 db:()=>({prepare:sql=>({bind:(...args)=>({first:async()=>customer,run:async()=>{if(sql.startsWith('UPDATE checkout_attempts SET selection_json'))customer.selection_json=args[0];return {meta:{changes:1}};}})})}),
 json:(value,status=200)=>Response.json(value,{status}),getOrder,saveOrder,...dates,
 payableStage:workflow.payableStage,scheduleText:workflow.scheduleText,
 ukHolidays:async()=>['2026-12-25','2026-12-28','2027-01-01'],
 queueMail:async(...args)=>{mails.push(args);return true;},textHash:async text=>'hash-'+text.length,
 env:{STRIPE_LIVE_SECRET_KEY:'fixture-not-a-real-key'},
 fetch:async(url,options)=>{assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');const body=Object.fromEntries(options.body);requests.push(body);return Response.json({id:'cs_fixture_'+requests.length,url:'https://checkout.stripe.com/fixture-not-real'});},
};
const admin=await moduleFile('app/api/admin/order/route.ts',common),customerRoute=await moduleFile('app/api/customer/order/route.ts',common),payment=await moduleFile('lib/product-payment.ts',common);
const fitRoute=await moduleFile('app/api/customer/fit-review/route.ts',common);
const formRequest=data=>{const body=new FormData();for(const [k,v]of Object.entries({queue:900001,...data}))body.set(k,String(v));return new Request('https://tekoto.com/api/fixture',{method:'POST',body});};
const today=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'});
assert.equal((await admin.POST(formRequest({action:'offer',total_pence:799500}))).status,409);
const send={action:'offer',confirm_offer:'send',settings_revision:'fixture'};
assert.equal((await admin.POST(formRequest({...send,settings_revision:'stale'}))).status,409);
assert.equal((await admin.POST(formRequest({...send,change_spec:'on'}))).status,409);
const shared=settings;settings=null;assert.equal((await admin.POST(formRequest(send))).status,409);settings={...shared,drawing_version:'old'};assert.equal((await admin.POST(formRequest(send))).status,409);settings={...shared,collection_point:'TBC'};assert.equal((await admin.POST(formRequest(send))).status,409);settings=shared;
customer.refund_status='succeeded';assert.equal((await admin.POST(formRequest(send))).status,409);customer.refund_status=null;
assert.equal(mails.length,0);
const issued=await admin.POST(formRequest({...send,total_pence:1,specification:'bogus custom field',spec_change:'unchecked change ignored',delivery_window:'bogus date',return_cost_estimate:'bogus cost'}));
assert.equal(issued.status,303);assert.match(issued.headers.get('Location'),/\/admin\?order=900001.*#queue-900001$/);
assert.equal(state.totalPence,799500);assert.equal(mails.length,1);assert.equal(state.paymentTimedOffer,true);assert.doesNotMatch(state.contract,/bogus|unchecked change/);assert.match(state.specification,/Cabinet finish: White/);
assert.equal((await admin.POST(formRequest(send))).status,409);assert.equal(mails.length,1);
const firstOffer=structuredClone(state);
const beforeBatch=customer.selection_json;customer.selection_json=JSON.stringify({...JSON.parse(beforeBatch),queueTermsVersion:freight.batchVersion});state={};
assert.equal((await admin.POST(formRequest(send))).status,303);
assert.equal(state.rollingEstimate,true);assert.match(state.contract,/90 calendar days/);assert.match(state.contract,/£2,000 below the planned £9,995/);
assert.equal(state.totalPence,799500);assert.match(state.deliveryWindow,new RegExp(dates.shiftDays(today,90)));
customer.selection_json=beforeBatch;state=firstOffer;
const legacySelection=customer.selection_json;
for(const delivery of ['collection','delivery']){
 customer.selection_json=JSON.stringify({...JSON.parse(legacySelection),delivery,queueTermsVersion:freight.collectionVersion});settings={...shared,collection_point:''};state={};
 assert.equal((await admin.POST(formRequest(send))).status,303);assert.match(state.contract,/Felixstowe or Southampton/);assert.match(state.contract,/exact address with your appointment/);
 assert.equal(state.totalPence,799500);assert.equal(state.appointmentAddress,true);assert.doesNotMatch(state.contract,/Fixture collection depot|warehouse named in your written offer/);
 assert.match(mails.at(-1)[4],/Felixstowe or Southampton/);
}
customer.selection_json=legacySelection;settings=shared;
state={};assert.equal((await admin.POST(formRequest({...send,change_spec:'on',spec_change:'Agreed cabinet handle variation'}))).status,303);assert.match(state.specification,/Agreed cabinet handle variation/);state=firstOffer;
const selection=JSON.parse(customer.selection_json);
assert.equal(offers.savedQuote(JSON.stringify({...selection,delivery:'delivery'}),'TEKOTO2000',200000).total,799500);assert.equal(offers.savedQuote(JSON.stringify({...selection,queueTermsVersion:'2026-11-17-queue-confirmation-v1',delivery:'delivery'}),'TEKOTO2000',200000).total,824500);assert.match(mails[0][4],/Fixture collection depot/);assert.match(mails[0][4],/£1,075/);
assert.equal(offers.savedQuote(JSON.stringify({...selection,queueTermsVersion:'2026-11-03'}),'TEKOTO2000',200000).days,10);
assert.throws(()=>offers.savedQuote(customer.selection_json,null,null));
assert.throws(()=>offers.savedQuote(JSON.stringify({...selection,selected:['custom']}),'TEKOTO2000',200000));

assert.equal(state.firstDue,dates.shiftDays(today,3));assert.ok(state.contract.includes('Fixture return depot'));
assert.equal((await admin.POST(formRequest({action:'supplier_deposit',day:today}))).status,409);
const firstForm=()=>({action:'accept_and_pay',stage:'first',agree:'on',contract_hash:state.contractHash,amount:1});
assert.equal((await customerRoute.POST(formRequest({...firstForm(),fit:'on'}))).status,409);
assert.equal((await fitRoute.POST(formRequest({}))).status,400);
assert.equal((await fitRoute.POST(formRequest({confirmed:'on'}))).status,200);
const savedFit=customer.selection_json;assert.ok(fitHelpers.dimensionConfirmation(JSON.parse(savedFit)));
assert.equal((await fitRoute.POST(formRequest({confirmed:'on'}))).status,200);assert.equal(customer.selection_json,savedFit);
assert.equal((await customerRoute.POST(formRequest({...firstForm(),contract_hash:'wrong'}))).status,409);
assert.equal((await customerRoute.POST(formRequest({...firstForm(),agree:''}))).status,409);
customer.refund_requested_at=today;assert.equal((await customerRoute.POST(formRequest(firstForm()))).status,403);delete customer.refund_requested_at;
const due=state.firstDue;state.firstDue=dates.shiftDays(today,-1);assert.equal((await customerRoute.POST(formRequest(firstForm()))).status,409);state.firstDue=due;
assert.equal(requests.length,0);
assert.equal((await customerRoute.POST(formRequest({action:'haulage_quote',postcode:'S65 3SH'}))).status,409);
const firstCheckout=await customerRoute.POST(formRequest(firstForm()));assert.equal(firstCheckout.status,303);assert.equal(firstCheckout.headers.get('Location'),'https://checkout.stripe.com/fixture-not-real');assert.equal(requests[0]['line_items[0][price_data][unit_amount]'],'349875');
assert.equal(state.firstPaid,undefined,'opening a checkout must not start an order');
async function verify(stage,index){const session={id:'cs_fixture_'+index,client_reference_id:requests[index-1].client_reference_id,payment_status:'paid',currency:'gbp',payment_intent:'pi_fixture_'+index,amount_total:Number(requests[index-1]['line_items[0][price_data][unit_amount]'])};await assert.rejects(payment.recordProductPayment({...session,amount_total:1}));await payment.recordProductPayment(session);await payment.recordProductPayment(session);assert.ok(state[stage+'Paid']);}
await verify('first',1);assert.ok(state.updatedArrivalWindow);
assert.equal((await admin.POST(formRequest({action:'supplier_deposit',day:today}))).status,303);
assert.equal((await admin.POST(formRequest({action:'supplier_balance',day:today}))).status,409);
assert.equal((await admin.POST(formRequest({action:'inspection',day:today}))).status,303);
assert.equal((await customerRoute.POST(formRequest({action:'pay',stage:'first'}))).status,409,'a stale first-payment form must never charge the second instalment');
assert.equal((await customerRoute.POST(formRequest({action:'pay',stage:'second'}))).status,303);assert.equal(requests[1]['line_items[0][price_data][unit_amount]'],'359775');await verify('second',2);assert.equal(state.estimatedUkArrival,dates.shiftDays(today,60));
assert.equal((await admin.POST(formRequest({action:'supplier_balance',day:today}))).status,303);
assert.equal((await admin.POST(formRequest({action:'shipment',day:today}))).status,303);
assert.equal(workflow.payableStage(state),null);
assert.equal((await admin.POST(formRequest({action:'clearance',day:today}))).status,303);
assert.equal(workflow.payableStage(state),'final');
assert.equal((await customerRoute.POST(formRequest({action:'pay',stage:'final'}))).status,303);assert.equal(requests[2]['line_items[0][price_data][unit_amount]'],'79950');await verify('final',3);
assert.equal((await customerRoute.POST(formRequest({action:'haulage_quote',postcode:'invalid'}))).status,400);
assert.equal((await customerRoute.POST(formRequest({action:'haulage_quote',postcode:'s653sh',access:'Level access'}))).status,303);
assert.equal(state.haulageRequest.postcode,'S65 3SH');assert.equal(requests.length,3);
assert.equal(workflow.payableStage(state),null);assert.equal((await admin.POST(formRequest({action:'local_delivery',day:today}))).status,303);
const readyReservation={...JSON.parse(customer.selection_json),queuePlan:'stock',queueTermsVersion:freight.stockVersion,promoCode:''};
customer.selection_json=JSON.stringify(readyReservation);customer.promo_code=null;customer.promo_discount_pence=null;state={};revision=-1;
const stockSend={...send,action:'stock_offer',stock_held:'yes',slot:dates.shiftDays(today,7)};
assert.equal((await admin.POST(formRequest(send))).status,409);
for(const bad of [{stock_held:''},{slot:dates.shiftDays(today,15)},{slot:today}])assert.equal((await admin.POST(formRequest({...stockSend,...bad}))).status,409);
assert.equal((await admin.POST(formRequest(stockSend))).status,303);assert.equal(state.readyStock,true);assert.equal(state.totalPence,999500);
assert.match(state.contract,/£9,896/);assert.doesNotMatch(state.contract,/45%|after your final 10%|90 calendar days/);assert.match(mails.at(-1)[3],/ready-stock/);
assert.equal((await customerRoute.POST(formRequest({action:'haulage_quote',postcode:'S65 3SH'}))).status,303,'a stock customer can check delivery costs before paying the product balance');
assert.equal((await customerRoute.POST(formRequest(firstForm()))).status,303);assert.equal(requests[3]['line_items[0][price_data][unit_amount]'],'989600');
await verify('first',4);assert.equal(state.finalPaid,state.firstPaid);assert.equal(state.supplierDepositDeadline,undefined);assert.equal(workflow.payableStage(state),null);
for(const stage of ['first','second','final'])assert.equal((await customerRoute.POST(formRequest({action:'pay',stage}))).status,409);
assert.equal((await admin.POST(formRequest({action:'supplier_deposit',day:today}))).status,409);
assert.equal((await admin.POST(formRequest({action:'local_delivery',day:today}))).status,303);
assert.throws(()=>offers.savedQuote(JSON.stringify({...readyReservation,queuePlan:'batch'}),null,null));
console.log('PASS: ready-stock offer requires an allocated unit and a near-term slot; only £9,896 after £99, no batch instalments or supplier deadlines.');
console.log('PASS: full isolated offer → acceptance → verified 45% → supplier deposit → inspection → verified 45% → supplier balance → shipment → clearance → verified 10% → handover; tampered amounts and premature milestones rejected. Only fake providers and memory used.');

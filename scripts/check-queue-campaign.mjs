import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const context = {
  console, Intl, Date, URLSearchParams, crypto,
  localStorage: { getItem: () => null, setItem() {} },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  fetch: async () => ({ok:true,json:async()=>({valid:false})}),
  location: { hash: "#home", search: "" },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
  addEventListener() {}, setTimeout: () => 0, clearTimeout() {},
  setInterval: () => 0, clearInterval() {}, requestAnimationFrame() {},
};
context.window = context;
vm.createContext(context);
for (const file of ["model.js", "vans.js", "van-fit.js", "app.js", "launch-overrides.js"]) {
  // Evaluate the real renderer stack without mounting DOM or starting timers.
  const source = fs.readFileSync(new URL("../public/" + file, import.meta.url), "utf8").replaceAll("render();", "void 0;");
  vm.runInContext(source, context, { filename: file });
}
const home = vm.runInContext("home()", context);
assert.match(home, /production queue place/);
assert.match(home, /Check if it fits my van/);
assert.match(home, /about 90 days from the start of batch production to UK port arrival/i);
assert.doesNotMatch(home, /January|30%|55%|15%|9–11 weeks/);
const terms = vm.runInContext("terms()", context);
assert.match(terms, /no automatic transfer to the following month/i);
assert.doesNotMatch(terms, /January|three months|second offer/);
const payment = vm.runInContext("step='payment'; choiceContent()", context);
assert.match(payment, /PRODUCTION BATCH QUEUE/);
assert.match(payment, /Join production queue · £99 by card/);
assert.match(payment, /subject to availability/);
assert.match(payment, /does not automatically forfeit/);
assert.doesNotMatch(payment, /id="launch-promo"/);
assert.match(payment, /id="queue-ack"/);
assert.match(payment, /data-provider="paypal"/);
assert.doesNotMatch(payment, /January|three months|second offer/);
vm.runInContext("februaryOffer={code:'TEKOTO2000',discountPence:200000,systemPricePence:799500};state.delivery={method:'delivery',pence:25000,confirmed:true}",context);
const discounted=vm.runInContext("M.calculate(state)",context);
assert.equal(discounted.base,799500);
assert.equal(discounted.total,799500);
assert.equal(discounted.thirty,359775);
assert.equal(discounted.fiftyFive,359775);
assert.equal(discounted.fifteen,79950);
const offerPayment=vm.runInContext("choiceContent()",context);
assert.match(offerPayment,/Save £2,000/);
assert.match(offerPayment,/No code needed/);
assert.match(offerPayment,/£3,498.75 due/);
assert.match(offerPayment,/Production batch discount/);
vm.runInContext("state.delivery={method:'collection',pence:0,confirmed:true}",context);
assert.equal(vm.runInContext("M.calculate(state).total",context),799500);
vm.runInContext("februaryOffer=null",context);
const included = vm.runInContext("includedIntro()", context);
assert.match(included, /Foldable double bed with sponge mattress/);
assert.match(included, /40 L portable fridge/);
assert.match(included, /Portable toilet/);
assert.match(included, /30 L fresh-water and 40 L grey-water tanks/);
assert.match(included, /Van and installation are not included/);
assert.match(home, /Child bunk and other optional upgrades are not included/);
assert.match(payment, /Van and installation are not included/);
assert.match(vm.runInContext("modulePhotos()", context), /Child bunks.*not included/);
assert.match(vm.runInContext("appearanceSamplePhotos()", context), /Reference photos may show optional equipment/);
assert.equal(vm.runInContext("state.catalogue.items.length", context), 0);
assert.equal(vm.runInContext("state.selected.length", context), 0);
const checkoutSource = fs.readFileSync(new URL("../app/api/checkout/start/route.ts", import.meta.url), "utf8");
assert.match(checkoutSource, /selected: \[\], specificationVersion: "tekoto-standard-2026-11-03"/);

const cohortSource = fs.readFileSync(new URL("../lib/queue-cohort.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(cohortSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const module = { exports: {} };
vm.runInNewContext(compiled, { exports: module.exports, module, require:()=>({queueContractVersion:'fixture'}) });
assert.equal(module.exports.currentQueueCohort, "Production batch queue");
assert.equal(module.exports.recordedQueueCohort('{"queueCohort":"January 2027 target batch"}'), "January 2027 target batch");
assert.equal(module.exports.recordedQueueCohort("{}"), null);
assert.equal(module.exports.recordedQueueCohort("broken"), null);

const sent = [];
const mail = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => "test-only" }) },
  ContentService: { createTextOutput: value => value },
  MailApp: { sendEmail: (...args) => sent.push(args) },
};
vm.createContext(mail);
vm.runInContext(fs.readFileSync(new URL("../notes/tekoto-mail-webhook.gs", import.meta.url), "utf8"), mail);
const payload = { event: "customer_queue_confirmation", secret: "test-only", queue: 13, reference: "TK-Q-000013-AABB0001", recipient: "test@example.com", amountPaidPence: 9900, cohort: "February 2027 delivery queue" };
mail.payload = payload;
assert.equal(vm.runInContext("doPost({postData:{contents:JSON.stringify(payload)}})", mail), "sent");
assert.match(JSON.stringify(sent), /February 2027 delivery queue/);
assert.doesNotMatch(JSON.stringify(sent), /January|9–11 weeks/);
console.log("PASS: campaign copy, standard inclusions/exclusions, no unpriced upgrades, checkout specification, historical cohorts and confirmation template.");

import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const script = fs.readFileSync('public/storefront/exit-brochure.js', 'utf8');
function visitor(mobile, saved = new Map()) {
 const handlers = {};
 let shown = 0;
 let now = 16000;
 const dialog = { showModal() { shown++; }, addEventListener() {} };
 const document = {
  visibilityState: 'visible', activeElement: null,
  getElementById() { return dialog; }, querySelector() { return null; },
  documentElement: { addEventListener(name, callback) { handlers[name] = callback; } },
  addEventListener(name, callback) { handlers[name] = callback; }
 };
 const window = { innerWidth: 390, innerHeight: 700, scrollY: 0,
  addEventListener(name, callback) { handlers[name] = callback; } };
 const context = { document, window, location: { pathname: '/', hash: '' },
  localStorage: { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) },
  performance: { now: () => now },
  matchMedia: query => ({ matches: query.includes('coarse') ? mobile : !mobile }) };
 now = 0;
 vm.runInNewContext(script, context);
 now = 16000;
 return {
  exit() {
   handlers.mousemove({ isTrusted: true, buttons: 0, clientY: 80 });
   handlers.mouseleave({ isTrusted: true, buttons: 0, relatedTarget: null, clientY: 0, clientX: 100 });
  },
  returnScroll() { window.scrollY = 1000; handlers.scroll(); window.scrollY = 900; handlers.scroll(); },
  shown: () => shown
 };
}
const saved = new Map();
let desktop = visitor(false, saved);
desktop.exit(); desktop.exit();
assert.equal(desktop.shown(), 1);
assert.equal(visitor(false, saved).shown(), 0);
const returning = visitor(false, saved); returning.exit(); assert.equal(returning.shown(), 0);
const mobile = visitor(true);
mobile.returnScroll(); mobile.returnScroll(); assert.equal(mobile.shown(), 1);
const markup = fs.readFileSync('lib/storefront.html', 'utf8');
assert.ok(markup.includes('/storefront/exit-brochure.js?v=20261219'));
assert.ok(fs.readFileSync('public/storefront/app.js', 'utf8').includes("fetch('/api/brochure/request'"));
const optional = 'Optional extra: bunk bed, £620 (not included in the £7,995 price)';
assert.ok(markup.includes('class="checkout-extras"') && markup.includes('Fold-away child bunk'));
assert.equal(JSON.parse(fs.readFileSync('lib/brochure-document.json')).optional_extra, optional);
for (const path of ['public/storefront/support-core.js', 'lib/website-support.cjs']) {
 const source = fs.readFileSync(path, 'utf8');
 assert.ok(source.includes(optional));
 assert.ok(source.includes('Do you do custom builds?'));
}
console.log('PASS: desktop and touch brochure offers, persistent frequency limit, shared request path and display copy');

assert.ok(fs.readFileSync('app/catalogue-invite.tsx','utf8').includes('fetch("/api/brochure/request"'));
assert.ok(fs.readFileSync('app/api/catalogue/route.ts','utf8').includes("../brochure/request/route"));

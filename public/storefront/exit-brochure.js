'use strict';

// Every automatic offer uses the same brochure form and confirmation path.
(() => {
 const dialog = document.getElementById('brochure-dialog');
 if (!dialog || typeof dialog.showModal !== 'function') return;
 const offeredKey = 'tekoto-brochure-offered-v1';
 const minimumVisit = 15000;
 let offered = false;
 let entered = false;
 let furthestScroll = 0;
 let previousScroll = window.scrollY;
 const started = performance.now();
 // An offer is remembered for seven days, not for ever, so a returning visitor
 // who still has not asked for the brochure can be offered it again.
 const quietPeriod = 7 * 86400000;
 try {
  const saved = localStorage.getItem(offeredKey);
  offered = saved === '1' ? false : Number(saved) > 0 && Date.now() - Number(saved) < quietPeriod;
 } catch {}
 // Offer on every step of the journey, including the delivery and reservation
 // step, where a visitor who is about to leave is most worth keeping in touch
 // with. Never after a completed reservation.
 const home = () => location.pathname === '/' && location.hash !== '#thanks';
 function remember() {
  offered = true;
  try { localStorage.setItem(offeredKey, String(Date.now())); } catch {}
 }
 function requested() {
  try { return (JSON.parse(localStorage.getItem('tekoto-three-step-v1') || 'null')?.records || []).some(r => r.email); }
  catch { return false; }
 }
 function offer() {
  if (offered || !home() || requested() || performance.now() - started < minimumVisit ||
      document.visibilityState !== 'visible' ||
      document.querySelector('dialog[open], [aria-modal="true"], #support-panel:not([hidden])') ||
      document.activeElement?.matches('input,textarea,select,[contenteditable="true"]')) return;
  remember();
  dialog.showModal();
 }
 document.documentElement.addEventListener('mousemove', event => {
  if (event.isTrusted && event.buttons === 0 && event.clientY > 60 && home()) entered = true;
 }, { passive: true });
 document.documentElement.addEventListener('mouseleave', event => {
  if (event.isTrusted && event.buttons === 0 && !event.relatedTarget && event.clientY <= 0 &&
      event.clientX > 0 && event.clientX < window.innerWidth && entered &&
      matchMedia('(hover: hover) and (pointer: fine)').matches) offer();
 });
 // Touch devices have no pointer exit. Offer on a return scroll after reading.
 window.addEventListener('scroll', () => {
  const current = window.scrollY;
  furthestScroll = Math.max(furthestScroll, current);
  if (matchMedia('(pointer: coarse)').matches && furthestScroll > window.innerHeight &&
      previousScroll - current > 20) offer();
  previousScroll = current;
 }, { passive: true });
 document.addEventListener('click', event => {
  if (event.target?.closest?.('[data-brochure], #correct-email')) remember();
 });
 dialog.addEventListener('close', remember);
})();

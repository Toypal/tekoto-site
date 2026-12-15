'use strict';

// Reuse the normal brochure form so delivery, consent and deduplication stay
// identical whether the visitor clicks the button or is offered it on exit.
(() => {
 const dialog=document.getElementById('brochure-dialog');
 if(!dialog||typeof dialog.showModal!=='function')return;
 const offeredKey='tekoto-brochure-offered-v1',minimumVisit=15000;
 let offered=false,entered=false,started=performance.now();
 try{offered=sessionStorage.getItem(offeredKey)==='1';}catch{}
 const home=()=>location.pathname==='/'&&['','#home','#main'].includes(location.hash);
 function remember(){offered=true;try{sessionStorage.setItem(offeredKey,'1');}catch{}}
 function requested(){
  try{return (JSON.parse(localStorage.getItem('tekoto-three-step-v1')||'null')?.records||[]).some(r=>r.email);}catch{return false;}
 }
 function reset(){entered=false;started=performance.now();}
 function move(event){
  if(event.isTrusted&&event.buttons===0&&event.clientY>60&&home())entered=true;
 }
 function leave(event){
  if(!event.isTrusted||event.buttons!==0||event.relatedTarget||event.clientY>0||event.clientX<=0||event.clientX>=window.innerWidth||
    !entered||offered||!home()||performance.now()-started<minimumVisit||document.visibilityState!=='visible'||
    !matchMedia('(hover: hover) and (pointer: fine)').matches||requested()||
    document.querySelector('dialog[open], [aria-modal="true"], #tekoto-cookie-banner, #support-panel:not([hidden])')||
    document.activeElement?.matches('input,textarea,select,[contenteditable="true"]'))return;
  dialog.showModal();remember();
 }
 document.documentElement.addEventListener('mousemove',move,{passive:true});
 document.documentElement.addEventListener('mouseleave',leave);
 document.addEventListener('click',event=>{
  if(event.target?.closest?.('[data-brochure], #correct-email'))remember();
 });
 dialog.addEventListener('close',remember);
 window.addEventListener('hashchange',reset);
 window.addEventListener('pageshow',reset);
 document.addEventListener('visibilitychange',reset);
})();

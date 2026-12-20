'use strict';

// Photo gallery: tapping any product photo opens every photo of that module.
// Visitors swipe or use the arrows to move between photos, and can switch to
// the other module without leaving the gallery.
(() => {
 const dialog=document.getElementById('photo-dialog'),image=document.getElementById('large-photo'),label=document.getElementById('large-photo-label');
 if(!dialog||!image||!label||typeof dialog.showModal!=='function')return;
 const modules=[
  {name:'Living & sleeping module',groups:['Sofa & dining','Bed']},
  {name:'Kitchen & shower module',groups:['Kitchen','Shower','Storage']}
 ];
 const sets=modules.map(()=>[]);
 document.querySelectorAll('.photo-group').forEach(group=>{
  const heading=group.querySelector('h3')?.textContent.trim()||'';
  const at=modules.findIndex(m=>m.groups.includes(heading));
  if(at<0)return;
  group.querySelectorAll('[data-photo]').forEach(button=>{
   const entry={src:button.dataset.photo,alt:button.dataset.alt||heading};
   sets[at].push(entry);button.dataset.galleryModule=String(at);button.dataset.galleryIndex=String(sets[at].length-1);
  });
 });
 if(!sets.some(s=>s.length))return;

 const bar=document.createElement('div');bar.className='gallery-bar';bar.hidden=true;
 bar.innerHTML='<button type="button" class="gallery-prev" aria-label="Previous photo">&#8249;</button><p class="gallery-count" aria-live="polite"></p><button type="button" class="gallery-next" aria-label="Next photo">&#8250;</button>';
 const other=document.createElement('button');other.type='button';other.className='gallery-other';other.hidden=true;
 const title=document.createElement('p');title.className='gallery-title';title.hidden=true;
 dialog.insertBefore(title,image);dialog.append(bar,other);
 let current=-1,index=0;

 function show(){
  const set=sets[current],entry=set[index];
  image.src=entry.src;image.alt=entry.alt;label.textContent=entry.alt;
  title.textContent=modules[current].name;
  bar.querySelector('.gallery-count').textContent=(index+1)+' / '+set.length;
  const next=sets.findIndex((s,i)=>i!==current&&s.length);
  other.hidden=next<0;if(next>=0){other.textContent='See the '+modules[next].name.toLowerCase()+' photos';other.dataset.module=String(next);}
 }
 function open(module,at){
  if(!sets[module]?.length)return;
  current=module;index=Math.max(0,Math.min(at||0,sets[module].length-1));
  bar.hidden=false;title.hidden=false;dialog.classList.add('is-gallery');show();
  if(!dialog.open)dialog.showModal();
 }
 function step(by){if(current<0)return;const n=sets[current].length;index=(index+by+n)%n;show();}
 function leave(){current=-1;bar.hidden=true;other.hidden=true;title.hidden=true;dialog.classList.remove('is-gallery');}

 // Capture phase: take over gallery photos before the single-photo handler runs.
 document.addEventListener('click',event=>{
  const button=event.target?.closest?.('[data-gallery-module]');
  if(button){event.preventDefault();event.stopImmediatePropagation();open(Number(button.dataset.galleryModule),Number(button.dataset.galleryIndex));return;}
  const single=event.target?.closest?.('[data-photo]');
  if(single)leave();
 },true);
 // On the delivery and payment step, each module card under "Your two-module
 // system" opens that module's photos. Delegated, so it keeps working if the
 // cards are redrawn.
 const cards=()=>[...document.querySelectorAll('.standard-module')];
 function decorate(){
  cards().forEach((card,at)=>{
   if(!sets[at]?.length||card.dataset.galleryCard)return;
   card.dataset.galleryCard=String(at);card.classList.add('gallery-card');card.tabIndex=0;card.setAttribute('role','button');
   card.setAttribute('aria-label','View all '+modules[at].name+' photos');
  });
 }
 decorate();
 const grid=document.querySelector('.standard-module-grid');
 if(grid&&window.MutationObserver)new MutationObserver(decorate).observe(grid,{childList:true,subtree:true});
 document.addEventListener('click',event=>{
  const card=event.target?.closest?.('.standard-module');if(!card)return;
  const at=cards().indexOf(card);if(at<0||!sets[at]?.length)return;
  open(at,0);
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Enter'&&event.key!==' ')return;
  const card=event.target?.closest?.('.standard-module');if(!card||event.target!==card)return;
  const at=cards().indexOf(card);if(at<0||!sets[at]?.length)return;
  event.preventDefault();open(at,0);
 });
 const overview=document.querySelector('.module-hero-image img');
 if(overview){overview.classList.add('gallery-trigger');overview.tabIndex=0;overview.setAttribute('role','button');overview.setAttribute('aria-label','Enlarge this picture');
  // Section two: enlarge the same picture only. The module galleries live in the next section.
  const go=()=>{leave();image.src=overview.currentSrc||overview.src;image.alt=overview.alt||'Tekoto';const cap=dialog.querySelector('#large-photo-label');if(cap)cap.textContent=overview.alt||'';if(!dialog.open)dialog.showModal();};overview.addEventListener('click',go);
  overview.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();go();}});}

 bar.querySelector('.gallery-prev').addEventListener('click',()=>step(-1));
 bar.querySelector('.gallery-next').addEventListener('click',()=>step(1));
 other.addEventListener('click',()=>open(Number(other.dataset.module),0));
 dialog.addEventListener('keydown',event=>{
  if(current<0)return;
  if(event.key==='ArrowLeft'){event.preventDefault();step(-1);}
  if(event.key==='ArrowRight'){event.preventDefault();step(1);}
 });
 let startX=null,startY=0;
 image.addEventListener('touchstart',event=>{const t=event.changedTouches[0];startX=t.clientX;startY=t.clientY;},{passive:true});
 image.addEventListener('touchend',event=>{
  if(startX===null||current<0)return;
  const t=event.changedTouches[0],dx=t.clientX-startX,dy=t.clientY-startY;startX=null;
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1);
 },{passive:true});
 dialog.addEventListener('close',()=>{if(current>=0)leave();});
})();

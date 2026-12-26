'use strict';

// Photo gallery: tapping any product photo opens every photo of that module.
// Visitors swipe or use the arrows to move between photos, and can switch to
// the other module without leaving the gallery.
(() => {
 const dialog=document.getElementById('photo-dialog'),image=document.getElementById('large-photo'),label=document.getElementById('large-photo-label');
 if(!dialog||!image||!label||typeof dialog.showModal!=='function')return;
 // Rooms in page order. Tapping a photo shows that photo first, then the rest of
 // its room, then every other room in order, each captioned with its room name.
 const rooms=[];
 document.querySelectorAll('.photo-group').forEach(group=>{
  const heading=group.querySelector('h3')?.textContent.trim()||'Tekoto';
  const at=rooms.length,entries=[];
  group.querySelectorAll('[data-photo]').forEach(button=>{
   entries.push({src:button.dataset.photo,alt:button.dataset.alt||heading,room:heading});
   button.dataset.galleryModule=String(at);button.dataset.galleryIndex=String(entries.length-1);
  });
  if(entries.length)rooms.push({name:heading,entries});
 });
 if(!rooms.length)return;
 const sets=[[]];
 const modules=[{name:'Living & sleeping module',groups:['Sofa & dining','Bed']},{name:'Kitchen & shower module',groups:['Kitchen','Shower','Storage']}];

 const bar=document.createElement('div');bar.className='gallery-bar';bar.hidden=true;
 bar.innerHTML='<button type="button" class="gallery-prev" aria-label="Previous photo">&#8249;</button><p class="gallery-count" aria-live="polite"></p><button type="button" class="gallery-next" aria-label="Next photo">&#8250;</button>';
 const other=document.createElement('button');other.type='button';other.className='gallery-other';other.hidden=true;
 const title=document.createElement('p');title.className='gallery-title';title.hidden=true;
 dialog.insertBefore(title,image);dialog.append(bar,other);
 let current=-1,index=0;

 function show(){
  const set=sets[0],entry=set[index];
  image.src=entry.src;image.alt=entry.alt;label.textContent=entry.alt===entry.room?'':entry.alt;
  title.textContent=entry.room;
  bar.querySelector('.gallery-count').textContent=(index+1)+' / '+set.length;
 }
 function open(room,at){
  const r=rooms[room];if(!r)return;
  const own=r.entries.slice(at||0).concat(r.entries.slice(0,at||0));
  sets[0]=own.concat(...rooms.filter((_,i)=>i!==room).map(x=>x.entries));
  current=0;index=0;bar.hidden=false;title.hidden=false;dialog.classList.add('is-gallery');show();
  if(!dialog.open)dialog.showModal();
 }
 function step(by){if(current<0)return;const n=sets[0].length;index=(index+by+n)%n;show();}
 function leave(){current=-1;bar.hidden=true;other.hidden=true;title.hidden=true;dialog.classList.remove('is-gallery');}

 document.addEventListener('click',event=>{
  const button=event.target?.closest?.('[data-gallery-module]');
  if(button){event.preventDefault();event.stopImmediatePropagation();open(Number(button.dataset.galleryModule),Number(button.dataset.galleryIndex));return;}
  const single=event.target?.closest?.('[data-photo]');
  if(single)leave();
 },true);
 // On the delivery and payment step, each module card under "Your two-module
 // system" opens that module's photos. Delegated, so it keeps working if the
 // cards are redrawn.
 const roomFor=at=>{const i=rooms.findIndex(r=>modules[at]?.groups.includes(r.name));return i<0?0:i;};
 const cards=()=>[...document.querySelectorAll('.standard-module')];
 function decorate(){
  cards().forEach((card,at)=>{
   if(card.dataset.galleryCard)return;
   card.dataset.galleryCard=String(at);card.classList.add('gallery-card');card.tabIndex=0;card.setAttribute('role','button');
   card.setAttribute('aria-label','View all '+modules[at].name+' photos');
  });
 }
 decorate();
 const grid=document.querySelector('.standard-module-grid');
 if(grid&&window.MutationObserver)new MutationObserver(decorate).observe(grid,{childList:true,subtree:true});
 document.addEventListener('click',event=>{
  const card=event.target?.closest?.('.standard-module');if(!card)return;
  const at=cards().indexOf(card);if(at<0)return;
  open(roomFor(at),0);
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Enter'&&event.key!==' ')return;
  const card=event.target?.closest?.('.standard-module');if(!card||event.target!==card)return;
  const at=cards().indexOf(card);if(at<0)return;
  event.preventDefault();open(roomFor(at),0);
 });
 const overview=document.querySelector('.module-hero-image img');
 if(overview){overview.classList.add('gallery-trigger');overview.tabIndex=0;overview.setAttribute('role','button');overview.setAttribute('aria-label','Enlarge this picture');
  // Section two: enlarge the same picture only. The module galleries live in the next section.
  const go=()=>{leave();image.src=overview.currentSrc||overview.src;image.alt=overview.alt||'Tekoto';const cap=dialog.querySelector('#large-photo-label');if(cap)cap.textContent=overview.alt||'';if(!dialog.open)dialog.showModal();};overview.addEventListener('click',go);
  overview.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();go();}});}

 bar.querySelector('.gallery-prev').addEventListener('click',()=>step(-1));
 bar.querySelector('.gallery-next').addEventListener('click',()=>step(1));
 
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

'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {AdminNotification} from '../../lib/admin-notifications';
type Feed={items:AdminNotification[];unread:number;total:number};
export default function Notifications(){
 const [feed,setFeed]=useState<Feed>({items:[],unread:0,total:0}),[open,setOpen]=useState(false),[selected,setSelected]=useState<AdminNotification|null>(null),[filter,setFilter]=useState<'unread'|'all'>('unread'),[error,setError]=useState(''),[loaded,setLoaded]=useState(false);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),sequence=useRef(0);
 const refresh=useCallback(async(id?:string)=>{
  const seq=++sequence.current;try{const response=await fetch('/api/admin/notifications',{credentials:'same-origin',cache:'no-store',...(id?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}:{})});if(!response.ok)throw Error(response.status===401?'Sign in again to see notifications.':'Notifications could not be updated. Please try again.');const data=await response.json() as Feed;if(seq===sequence.current){setFeed(data);setLoaded(true);setError('')}}catch(e){if(seq===sequence.current)setError(e instanceof Error?e.message:'Notifications unavailable.')}} ,[]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(!document.hidden)void refresh()},30000);const focus=()=>{void refresh()};window.addEventListener('focus',focus);window.addEventListener('tekoto-notifications-changed',focus);return()=>{clearInterval(timer);window.removeEventListener('focus',focus);window.removeEventListener('tekoto-notifications-changed',focus)}},[refresh]);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)}},[open]);
 const inspect=(item:AdminNotification)=>{setSelected(item);if(!item.read_at)void refresh(item.id)};
 const date=(value:string)=>new Date(value).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'});
 return <div className="admin-notifications" ref={root}>
  <button className="admin-notification-trigger" type="button" ref={trigger} aria-controls="admin-notification-panel" aria-expanded={open} aria-label={`Notifications${feed.unread?`, ${feed.unread} unread`:''}`} onClick={()=>{setOpen(!open);if(!open){setSelected(null);void refresh()}}}>
   <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span className="admin-notification-label">Notifications</span>
   {feed.unread>0&&<span className="admin-notification-badge" aria-hidden="true">{feed.unread>99?'99+':feed.unread}</span>}
  </button>
  <span className="admin-notification-sr" role="status" aria-live="polite">{loaded?`${feed.unread} unread notifications`:''}</span>
  {open&&<section id="admin-notification-panel" className="admin-notification-panel" aria-label="Notification centre">
   <header><div><h2>Notifications</h2><p>{loaded?`${feed.unread} unread`:'Loading notifications…'}</p></div><button type="button" aria-label="Close notifications" onClick={()=>{setOpen(false);trigger.current?.focus()}}>×</button></header>
   {error&&<div className="admin-notification-error" role="alert">{error} <button type="button" onClick={()=>void refresh()}>Try again</button></div>}
   {selected?<div className="admin-notification-detail"><button type="button" className="admin-notification-back" onClick={()=>setSelected(null)}>Back to notifications</button><span className="admin-notification-kind">{selected.kind}</span><h3>{selected.title}</h3><time dateTime={selected.created_at}>{date(selected.created_at)}</time><p>{selected.body}</p><a href={selected.href} className="admin-notification-record">Open record</a></div>:<>
    <div className="admin-notification-filters" aria-label="Notification filter"><button type="button" aria-pressed={filter==='unread'} onClick={()=>setFilter('unread')}>Unread ({feed.unread})</button><button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All</button></div>
    <div className="admin-notification-list">{feed.items.filter(i=>filter==='all'||!i.read_at).map(item=><button type="button" className={`admin-notification-item ${item.read_at?'':'is-unread'}`} key={item.id} onClick={()=>inspect(item)}><span className="admin-notification-kind">{item.kind}{!item.read_at&&<span className="admin-notification-dot" aria-label="Unread"/>}</span><strong>{item.title}</strong><span className="admin-notification-preview">{item.body}</span><time dateTime={item.created_at}>{date(item.created_at)}</time></button>)}{loaded&&!feed.items.some(i=>filter==='all'||!i.read_at)&&<p className="admin-notification-empty">{filter==='unread'?'You’re all caught up.':'No notifications yet.'}</p>}</div>
    {feed.total>feed.items.length&&<p className="admin-notification-footnote">Showing the latest 250, with unread items first. Open an item to see more.</p>}
   </>}
  </section>}
 </div>;
}
// Viewing a support record directly also clears its notification when it enters view.
export function SupportReadTracker(){
 useEffect(()=>{const pending=new Set<string>();const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;const element=entry.target as HTMLElement,id=element.dataset.notificationId;if(!id||pending.has(id))continue;pending.add(id);void fetch('/api/admin/notifications',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}).then(r=>{if(r.ok){observer.unobserve(element);window.dispatchEvent(new Event('tekoto-notifications-changed'))}else pending.delete(id)}).catch(()=>pending.delete(id))}},{threshold:0.5});document.querySelectorAll('[data-notification-id]').forEach(el=>observer.observe(el));return()=>observer.disconnect()},[]);return null;
}

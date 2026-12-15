'use client';
import {useExtras} from './extras';
import {formatGBP} from '../../lib/extras-core';
import {useRef,type ReactNode} from 'react';
export default function StagePayment({amount,label,children,prominent=false,stageId}:{stageId:string;amount:string;label:string;children:ReactNode;prominent?:boolean}){
 const {quote}=useExtras();amount=formatGBP(quote.schedule.find(s=>s.id===stageId)?.amount||0);
 const dialog=useRef<HTMLDialogElement>(null);
 return <><button type="button" className={'reservation-pay-stage'+(prominent?' prominent':'')} onClick={()=>dialog.current?.showModal()}>{prominent?'Pay now · ':'Pay early · '}{amount}</button><dialog ref={dialog} className="reservation-payment-dialog" aria-label={label+' payment'} onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.currentTarget.close()}}}><button type="button" className="reservation-dialog-close" aria-label="Close payment review" onClick={()=>dialog.current?.close()}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg></button><p className="portal-eyebrow">REVIEW YOUR PAYMENT</p><h2>{label} · {amount}</h2>{children}</dialog></>;
}

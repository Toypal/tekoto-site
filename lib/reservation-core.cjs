/* Shared offer, dates, payment arithmetic and paused email/CRM lifecycle. */
(function(root){'use strict';
const VERSION='tekoto-reservation-2026-12-28-v5',PREVIOUS_VERSION='tekoto-reservation-2026-12-05-v4',LEGACY_VERSION='tekoto-reservation-2026-12-03-v3',TOTAL=799500,STANDARD=999500,PROMOTION_END='2027-02-01T00:00:00.000Z',DEPOSIT=9900,DAY=86400000;
const money=p=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',minimumFractionDigits:p%100?2:0,maximumFractionDigits:2}).format(p/100);
function offer(plan='batch',at=Date.now()){if(!['batch','stock'].includes(plan))throw Error('Choose a valid delivery option');return plan==='stock'?{id:plan,label:'15-day delivery',total:999500,days:15,available:false}:{id:plan,label:'90-day delivery',total:Number(at)<Date.parse(PROMOTION_END)?TOTAL:STANDARD,days:90,available:true};}
function delivery(at=Date.now(),plan='batch'){
 const chosen=offer(plan);
 const d=new Date(at);if(!Number.isFinite(d.getTime()))throw Error('A valid payment date is required');
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));
 const target=new Date(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day)+chosen.days,12));
 return {days:chosen.days,date:target.toISOString().slice(0,10),month:new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',month:'long',year:'numeric'}).format(target),basis:chosen.days+' calendar days from your first payment or verified £99 reservation payment',condition:'All scheduled payments must be received on time.'};
}
function deadline(at,days){
 const d=new Date(at);if(!Number.isFinite(d.getTime()))throw Error('A valid reservation payment time is required');
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));
 const target=new Date(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day)+days,12));
 const date=target.toISOString().slice(0,10),offset=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',timeZoneName:'shortOffset'}).formatToParts(target).find(x=>x.type==='timeZoneName').value;
 const m=offset.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/),minutes=m?(m[1]==='-'?-1:1)*(Number(m[2])*60+Number(m[3]||0)):0;
 return new Date(Date.parse(date+'T23:59:59.999Z')-minutes*60000).toISOString();
}
function schedule(plan='batch',paidAt=null,total=null,firstDays=7,version=VERSION){
 const price=total??offer(plan,paidAt??Date.now()).total;offer(plan);
 const v5=version===VERSION;
 const rows=plan==='stock'?[
 {id:'reservation',label:'Reserve today',amount:DEPOSIT,when:'Today'},
 {id:'order',label:'Remaining balance',amount:989600,when:'Before delivery'}
 ]:v5?[
 {id:'reservation',label:'Reserve today',amount:DEPOSIT,when:'Today'},
 {id:'order',label:'First payment, less your £99',percent:25,amount:0,dueDays:firstDays,when:'Today, or within '+firstDays+' days of a £99 reservation'},
 {id:'production',label:'Second payment',percent:25,amount:0,dueDays:30,when:'Day 30'},
 {id:'shipment',label:'Third payment',percent:25,amount:0,dueDays:60,when:'Day 60'},
 {id:'handover',label:'Final payment',percent:25,amount:0,dueDays:80,when:'Day 80, before delivery'}
 ]:[
 {id:'reservation',label:'Reserve today',amount:DEPOSIT,when:'Today'},
 {id:'order',label:'20%, less your £99',percent:20,amount:150000,dueDays:firstDays,when:'Within '+firstDays+' days of reservation'},
 {id:'production',label:'25%',percent:25,amount:199875,dueDays:35,when:'Within 35 days of reservation'},
 {id:'shipment',label:'35%',percent:35,amount:279825,dueDays:60,when:'Within 60 days of reservation'},
 {id:'handover',label:'Final 20%',percent:20,amount:159900,dueDays:80,when:'Within 80 days of reservation, before delivery'}
 ];
 if(plan==='batch'&&v5){const q=quarter(price);rows[1].amount=q-DEPOSIT;rows[2].amount=q;rows[3].amount=q;rows[4].amount=price-3*q;}
 else if(plan==='batch'){for(const row of rows)if(row.percent)row.amount=Math.round(price*row.percent/100)-(row.id==='order'?DEPOSIT:0);}
 if(paidAt!==null)for(const stage of rows)if(stage.dueDays){stage.dueAt=deadline(paidAt,stage.dueDays);stage.status=stage.id==='order'?'due':'scheduled';}
 return rows;
}
// Four equal payments, each rounded up to a whole pound; the final payment takes the difference.
function quarter(total){return Math.ceil(total/400)*100;}
function terms(plan='batch',at=Date.now()){const chosen=offer(plan,at);return [
 'TEKOTO ORDER AND £99 RESERVATION TERMS · '+VERSION,
 'Heartoid Ltd trading as Tekoto, company 14102802. 338a Regents Park Road, Office 3 and 4, London N3 2LN. info@tekoto.com.',
 'Order your Tekoto two-module system by paying your first payment today, or pay £99 to reserve your delivery slot. The system price is '+money(chosen.total)+' including VAT, paid in four equal payments. The £99 is credited once against '+(plan==='stock'?'your remaining balance':'your first payment')+'; it is not an extra charge. The remaining system payments total '+money(chosen.total-DEPOSIT)+'. The van and installation are not included. UK-wide delivery starts from £250 and varies by postcode.',
 ...(plan==='batch'&&chosen.total===TOTAL?['Save £2,000. Order, or pay the £99 reservation, by 31 January 2027, UK time, to hold the £7,995 including VAT system price. Complete the first product instalment by the dated deadline in your account to keep the saving. Standard price £9,995 including VAT.']:[]),
 'Estimated delivery is approximately '+chosen.days+' calendar days from your successful first payment or £99 reservation payment, whichever comes first. We record the estimated date and month when payment is confirmed. It is an estimate, not a guaranteed arrival date. Inspection, shipping, customs clearance and available transport can affect timing. We notify you of changes.',
 'Your estimated window depends on all scheduled payments being received on time. '+(plan==='stock'?'The remaining balance must be paid before delivery.':'You pay the system price in four equal payments: the first payment today (or, if you reserve for £99, the rest of the first payment within 7 days), the second on day 30, the third on day 60 and the final payment on day 80, before delivery. All days are calendar days counted from your first payment or £99 reservation payment, whichever comes first, with payment due by 23:59 UK time on the due date. Your £99 is included in your first payment. No later offer or message starts or resets these deadlines.')+' If you miss a payment deadline, your original window may no longer be available. We contact you about the missed payment and any revised window. There is no automatic reassignment to next month or forfeiture of money.',
 schedule(plan,null,chosen.total).map(s=>s.label+': '+money(s.amount)+' — '+s.when+'.').join('\n'),
 'Your payment schedule and system specification are shown before reservation. We provide your dated payment schedule as soon as the £99 reservation payment is confirmed. Later payments are not charged automatically; you pay each request by its deadline. The reservation alone is not the later product order.',
 'You may cancel for a full £99 refund at any time before accepting a product order. Email info@tekoto.com with your payment email and reservation reference. A refund ends your reservation. Refunds normally take 3–7 working days to process, subject to statutory deadlines; your payment provider may take additional time. Product-order cancellation and statutory rights remain unaffected.',
 'Collection is by arrangement. Optional home delivery is quoted separately by postcode and is only booked if you accept its price. UK-wide delivery starts from £250 and varies by postcode.'
].join('\n\n');}
function prepare(r,kind,at=Date.now(),extra={}){
 if(r.emailBlocked)return;
 const marketing=['reservation_reminder','brochure','fit_details'].includes(kind);
 if(marketing&&(!r.marketing||!r.emailVerified||r.contactStopped))return;
 const key=[r.id,VERSION,kind,extra.milestone||'',extra.dueAt||''].join(':');r.outbox=r.outbox||[];if(r.outbox.some(m=>m.key===key))return;
 const chosen=offer(r.plan||'batch');
 const first=String(r.name||'there').trim().split(/\s+/)[0],g='Hi '+first+',\n\n',month=r.deliveryWindow?.month||delivery(at,r.plan||'batch').month;
 const due=extra.dueAt?new Date(extra.dueAt).toLocaleDateString('en-GB',{timeZone:'Europe/London'}):'';
 const amount=extra.amount?money(extra.amount):'';
 const templates={
 verify:['confirm your Tekoto email','Confirm your email address to receive the Tekoto brochure and the product follow-ups you requested. This confirmation does not make a payment or reserve a delivery window.','Confirm my email','email-confirmation'],
 brochure:['your Tekoto brochure','Your Tekoto brochure brings together product photographs, layouts and specifications for the fixed two-module system. Your reservation and its current delivery-window status are available in your saved record.','Open my brochure','brochure'],
 reservation_reminder:['your Tekoto reservation','Your selected van fits the Tekoto reference. You can reserve your Tekoto for £99, credited towards the '+money(chosen.total)+' price including VAT.\n\nYour estimated delivery month is calculated when your payment succeeds. Review the payment stages and delivery conditions before paying.','Review my £99 reservation','reservation'],
 reservation_receipt:['your £99 Tekoto reservation is confirmed','Your £99 payment is confirmed. Reservation: '+(r.payment?.reference||r.id)+'.\n\nEstimated delivery: '+month+'. The '+chosen.days+'-day estimate starts from your confirmed reservation payment and depends on later payments being received on time.\n\n'+(r.paymentSchedule||schedule(r.plan||'batch')).map(s=>s.label+': '+money(s.amount)+' — '+s.when+(s.dueAt?' (due '+new Date(s.dueAt).toLocaleDateString('en-GB',{timeZone:'Europe/London'})+')':'')+'.').join('\n')+'\n\nYour £99 is refundable before you accept a product order. Optional home delivery is quoted separately. Later payments are not automatic.','View my reservation','reservation'],
 payment_due:['your Tekoto '+amount+' payment request','Your '+(extra.milestone||'next')+' payment of '+amount+' is now requested. Due date: '+due+'.\n\nThis due date is measured from your confirmed £99 reservation payment. Your estimated '+month+' delivery window depends on payments arriving on time.','Review my payment request','payment'],
 payment_reminder:['your Tekoto payment is due '+due,'Your '+amount+' payment is due '+due+'. Your due date is measured from your confirmed £99 reservation payment.\n\nPaying on time keeps your estimated '+month+' delivery window on track.','View my payment request','payment'],
 window_lost:['your Tekoto delivery window needs updating','Your scheduled '+amount+' payment due '+due+' has not been confirmed. Your original '+month+' window is no longer held.\n\nWe will confirm the next available window and your options. No new delivery month has been assigned and no payment has been forfeited automatically.','View my reservation','reservation'],
 payment_received:['your Tekoto payment is confirmed','Your '+amount+' payment has been confirmed and your reservation record is updated.\n\nView your remaining payment stages and delivery-window status in your saved record.','View my reservation','reservation'],
 reservation_refund:['your Tekoto £99 refund is confirmed','Your £99 reservation refund has been confirmed and your reservation is closed. Your provider may take additional time to show the credit.','View my reservation','reservation']
 };
 const t=templates[kind];if(!t)throw Error('Unknown reservation email');
 r.outbox.push({kind,key,from:'Tekoto <info@tekoto.com>',to:r.email,subject:first+', '+t[0],body:g+t[1]+'\n\nTekoto',cta:t[2],destination:t[3],marketing,status:'Prepared — not sent',preparedAt:new Date(at).toISOString(),termsVersion:VERSION,footer:'Heartoid Ltd trading as Tekoto · Company 14102802\nUnsubscribe from Tekoto follow-up emails'});
}
function create(input,at=Date.now()){
 if(!input.id||!input.name?.trim()||!/^\S+@\S+\.\S+$/.test(input.email||''))throw Error('Name and email required');
 if(input.row?.verdict!=='Fits')throw Error('A confirmed fit is required before reservation');
 if(input.termsAccepted!==true)throw Error('Accept the reservation terms');
 const chosen=offer(input.plan||'batch',at);
 if(!chosen.available)throw Error('15-day delivery is currently unavailable');
 return {plan:chosen.id,systemPrice:chosen.total,id:input.id,name:input.name.trim(),email:input.email.trim().toLowerCase(),phone:input.phone||'',registration:input.registration||null,vehicleId:input.row.id,vehicleLabel:[input.row.make,input.row.model,input.row.years,input.row.variant].filter(Boolean).join(' · '),fit:'fits',fitReference:input.reference,decisionSnapshot:input.row,postcode:input.postcode||'',source:'reservation',marketing:!!input.marketing,emailVerified:false,created:new Date(at).toISOString(),stage:'Reservation checkout requested',nextAction:'Pay £99 in secure checkout',paidStatus:'Not paid',email1:'Not sent',email2:'Not sent',email3:'Not sent',terms:{version:VERSION,text:terms(chosen.id,at),acceptedAt:new Date(at).toISOString()},paymentSchedule:schedule(chosen.id,null,chosen.total),deliveryWindow:null,outbox:[],history:[{time:new Date(at).toISOString(),action:'Reservation requested; no payment confirmed'}]};
}
function paid(r,event){
 if(event.verified!==true||event.amount!==DEPOSIT||event.currency!=='GBP'||!event.reference||!['stripe','paypal'].includes(event.provider))throw Error('Verified £99 GBP provider payment required');
 const at=Date.parse(event.paidAt);if(!Number.isFinite(at))throw Error('Provider payment time required');
 if(r.payment){if(r.payment.reference===event.reference)return r;throw Error('A different payment is already recorded')}
 r.payment={reference:event.reference,provider:event.provider,paidAt:new Date(at).toISOString(),amount:DEPOSIT,currency:'GBP',verified:true};r.deliveryWindow={...delivery(at,r.plan||'batch'),state:'Reserved — payments must remain on time'};r.paidStatus='Paid £99';r.systemPrice=offer(r.plan||'batch',at).total;r.paymentSchedule=schedule(r.plan||'batch',at,r.systemPrice);r.scheduleAnchor=r.payment.paidAt;r.stage='Reservation confirmed';const first=r.paymentSchedule.find(s=>s.id==='order');r.nextAction='Pay '+money(first.amount)+' by '+first.dueAt?.slice(0,10);
 r.history.push({time:new Date(at).toISOString(),action:'Verified £99 payment; saved '+r.deliveryWindow.month+' estimate'});prepare(r,'reservation_receipt',at);prepare(r,'payment_due',at,{milestone:'order',amount:first.amount,dueAt:first.dueAt});return r;
}
function requestPayment(r,id,dueAt,at=Date.now()){
 if(!r.payment||r.refunded)throw Error('An active paid reservation is required');
 const stage=r.paymentSchedule.find(s=>s.id===id);if(!stage||id==='reservation')throw Error('Unknown payment stage');
 const due=Date.parse(stage.dueAt||dueAt);if(!Number.isFinite(due))throw Error('A fixed due date is required');
 if(stage.dueAt&&dueAt&&Date.parse(dueAt)!==due)throw Error('Payment deadlines are fixed to the reservation date');
 if(stage.status==='paid')return r;
 for(const earlier of r.paymentSchedule.slice(1,r.paymentSchedule.indexOf(stage)))if(earlier.status!=='paid')throw Error('Earlier instalment is unpaid');
 stage.dueAt=new Date(due).toISOString();stage.status='due';r.stage='Awaiting '+stage.label;r.nextAction='Pay '+money(stage.amount)+' by '+stage.dueAt.slice(0,10);prepare(r,'payment_due',at,{milestone:id,amount:stage.amount,dueAt:stage.dueAt});return r;
}
function tick(r,at=Date.now()){
 if(!r.payment||r.refunded)return r;
 const s=r.paymentSchedule.find(s=>s.id!=='reservation'&&s.status!=='paid');if(!s?.dueAt)return r;
 const due=Date.parse(s.dueAt);
 if(at>due){if(s.status!=='overdue'){s.status='overdue';r.deliveryWindow.state='Window lost — revised date required';r.stage='Payment overdue';r.nextAction='Confirm payment options and revised delivery window';for(const m of r.outbox)if(m.status==='Prepared — not sent'&&m.kind==='payment_reminder')m.status='Cancelled — payment overdue';prepare(r,'window_lost',at,{milestone:s.id,amount:s.amount,dueAt:s.dueAt});}}
 else if(!r.deliveryWindow.state.startsWith('Window lost')){
  if(s.status==='scheduled'&&due-at<=7*DAY)requestPayment(r,s.id,s.dueAt,at);
  else if(s.status==='due'&&due-at<=2*DAY)prepare(r,'payment_reminder',at,{milestone:s.id,amount:s.amount,dueAt:s.dueAt});
 }
 return r;
}
function receivePayment(r,id,event){
 const s=r.paymentSchedule.find(s=>s.id===id);if(!r.payment||!s||id==='reservation'||event.verified!==true||event.amount!==s.amount||event.currency!=='GBP'||!event.reference||!s.dueAt)throw Error('Verified matching payment request required');
 if(s.status==='paid'){if(s.reference===event.reference)return r;throw Error('Payment already recorded')}
 const at=Date.parse(event.paidAt);if(!Number.isFinite(at)||at<Date.parse(r.payment.paidAt))throw Error('Valid payment time required');
 for(const earlier of r.paymentSchedule.slice(1,r.paymentSchedule.indexOf(s)))if(earlier.status!=='paid')throw Error('Earlier instalment is unpaid');
 // A late payment cannot silently restore the original window.
 if(at>Date.parse(s.dueAt)){r.deliveryWindow.state='Window lost — revised date required';r.nextAction='Confirm a revised delivery window';}
 s.status='paid';s.reference=event.reference;s.paidAt=new Date(at).toISOString();if(id==='order')r.productOrderAccepted=true;
 for(const m of r.outbox)if(m.status==='Prepared — not sent'&&m.kind==='payment_reminder'&&m.key.includes(':'+id+':'))m.status='Cancelled — payment received';
 prepare(r,'payment_received',at,{milestone:id,amount:s.amount,dueAt:s.dueAt});if(!r.deliveryWindow.state.startsWith('Window lost')){const next=r.paymentSchedule.find(p=>p.id!=='reservation'&&p.status!=='paid');r.stage=next?'Reservation on track':'System payments complete';r.nextAction=next?'Pay '+money(next.amount)+' by '+next.dueAt.slice(0,10):'Await delivery';}return r;
}
function refund(r,event){if(!r.payment||r.productOrderAccepted||event.verified!==true||event.amount!==DEPOSIT||!event.reference)throw Error('Verified reservation refund required before product order');if(r.refunded)return r;for(const m of r.outbox)if(m.status==='Prepared — not sent'&&['payment_due','payment_reminder','reservation_reminder'].includes(m.kind))m.status='Cancelled — reservation refunded';r.refunded=true;r.paidStatus='Refunded £99';r.stage='Reservation refunded';r.nextAction='Closed';r.deliveryWindow.state='Cancelled';prepare(r,'reservation_refund',event.at||Date.now());return r;}
const api={VERSION,PREVIOUS_VERSION,LEGACY_VERSION,quarter,TOTAL,STANDARD,PROMOTION_END,DEPOSIT,money,offer,delivery,deadline,schedule,terms,create,paid,requestPayment,receivePayment,refund,tick,prepare};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TekotoReservation=api;
})(typeof window==='undefined'?{}:window);

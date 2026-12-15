import {isReservation} from '../../../../lib/reservation-account';
import { owner,csrfOkay,audit } from '../../../../lib/admin';
import { db,json } from '../../../../lib/checkout';
import { getOrder,saveOrder,scheduleText, type OrderState } from '../../../../lib/order-workflow';
import { instalments,londonDay,validDay,ukHolidays,supplierSchedule,shiftDays } from '../../../../lib/order-schedule';
import { savedQuote,standardSpec,drawingBasis,readSharedOffer,readyTerms,offerEstimate } from '../../../../lib/standard-offer';
import { queueMail } from '../../../../lib/mail-jobs';
import { agreementTerms,freightEstimate,outwardPolicy,previousOutwardPolicy,collectionPolicy } from '../../../../lib/product-agreement';
import { textHash } from '../../../../lib/contract-text';

export async function POST(request:Request){
 const user=await owner();if(!user)return json({error:'Owner sign-in required'},403);if(!csrfOkay(request))return json({error:'Invalid origin'},403);
 const f=await request.formData(),queue=Number(f.get('queue')),action=String(f.get('action')||'');
 const row=await db().prepare("SELECT a.customer_email,a.selection_json,s.first_paid_at,s.refund_status,s.refund_requested_at,p.code AS promo_code,p.discount_pence AS promo_discount_pence FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id LEFT JOIN live_queue_admin s ON s.queue_number=q.queue_number LEFT JOIN promo_reservations p ON p.attempt_id=q.attempt_id AND p.status='paid' WHERE q.queue_number=? AND a.mode='live' AND q.paid_at IS NOT NULL").bind(queue).first<{customer_email:string;selection_json:string;first_paid_at:string|null;refund_status:string|null;refund_requested_at:string|null;promo_code:string|null;promo_discount_pence:number|null}>();
 if(!row||row.refund_status||row.refund_requested_at)return json({error:'Active paid queue record required'},409);
 if(row&&isReservation(JSON.parse(row.selection_json)))return json({error:'Use the reservation customer record; legacy offers do not apply.'},409);
 try{
 const {state:s,revision}=await getOrder(queue);let notify=false;
 const back=(sent:boolean)=>Response.redirect(new URL('/admin?order='+queue+'&mail='+(sent?'sent':'review_required')+'#queue-'+queue,request.url),303);
 if(action==='retry_offer'){
   if(!s.offerAt||!s.contract||s.firstPaid||row.first_paid_at||!s.firstDue||s.firstDue<londonDay())throw Error('There is no current unpaid offer to resend.');
   return back(await queueMail('order-'+queue+'-offer',queue,row.customer_email,'Your Tekoto offer and payment schedule',scheduleText(queue,s)));
 }
 if(action==='offer'||action==='stock_offer'){
   if(s.offerAt||s.firstPaid||row.first_paid_at)throw Error('This order already has an offer or a recorded payment. No new offer was sent.');
   if(f.get('confirm_offer')!=='send')throw Error('Use Send offer on the customer record.');
   const quote=savedQuote(row.selection_json,row.promo_code,row.promo_discount_pence),settings=await readSharedOffer();
   if(!settings||!readyTerms(settings,quote.delivery,quote.addressPromised)||settings.revision!==f.get('settings_revision'))throw Error('The standard offer is not ready or has changed. Refresh the customer record.');
   if(quote.stock!==(action==='stock_offer'))throw Error('Offer type must match the paid reservation.');
   if(quote.stock&&(f.get('stock_held')!=='yes'||!validDay(String(f.get('slot')||''))||String(f.get('slot'))<=londonDay()||String(f.get('slot'))>shiftDays(londonDay(),14)))throw Error('Confirm a UK unit is held for this customer and a handover slot is available within two weeks.');
   const changed=f.get('change_spec')==='on',variation=changed?String(f.get('spec_change')||'').trim():'';
   if(changed&&(!variation||variation.length>1500))throw Error('Enter the agreed specification change (1–1,500 characters), or untick the change.');
   const total=quote.total;instalments(total);
   const specification=[standardSpec,'Cabinet finish: '+quote.finish+'.',drawingBasis,quote.addressPromised?('Free collection by appointment from '+settings.collection_point+'. Optional postcode haulage is separate.'):quote.separateHaulage||quote.delivery==='collection'?collectionPolicy:`UK delivery: £${(quote.carriage/100).toFixed(2)} including VAT, as recorded in your reservation.`,...(changed?['Agreed variation for this order: '+variation]:[])].join('\n');
   const returnsAddress=settings.returns_address,returnCostEstimate=freightEstimate,today=londonDay();
   const slot=String(f.get('slot')||'');
   const {due:firstDue,window:deliveryWindow}=quote.stock?{due:[shiftDays(today,3),shiftDays(slot,-1)].sort()[0],window:'UK stock held for you. Available for handover by '+slot+'. Free collection by appointment. Optional postcode delivery requires a separate accepted quote.'}:offerEstimate(today,quote.days,await ukHolidays(),quote.rolling);
   const contract=quote.stock?[`TEKOTO UK READY-STOCK OFFER — Queue #${queue}`,`Issued: ${today}. Accept and pay by ${firstDue}.`,specification,deliveryWindow,agreementTerms(returnsAddress,returnCostEstimate,undefined,true,true)].join('\n\n'):[`TEKOTO PRODUCT OFFER — Queue #${queue}`,`Issued: ${today}; first payment due: ${firstDue}.`,`Seller: Heartoid Ltd, trading as Tekoto, company 14102802, 338a Regents Park Road, Office 3 and 4, London, N3 2LN. info@tekoto.com.`,`Final specification: ${specification}`,`Total including VAT${quote.separateHaulage?' (product only; optional haulage excluded)':' and chosen delivery'}: £${(total/100).toFixed(2)}. Van and installation excluded.`,...(quote.rolling&&row.promo_discount_pence?[`Your batch price reflects staged payments during production and import: £${(row.promo_discount_pence/100).toLocaleString('en-GB')} below the planned £9,995 UK ready-stock price for the same system.`]:[]),`Delivery window: ${deliveryWindow}. Estimate, subject to written updates and statutory delay rights.`,`Payments: 45% on acceptance with £99 credited; 45% after inspection before shipment; 10% after shipment and UK customs clearance are recorded, before handover. Customer second payment is due three England/Wales working days before the supplier balance, calculated 45 calendar days after the recorded supplier deposit. No automatic card charges.`,agreementTerms(returnsAddress,returnCostEstimate,quote.addressPromised?previousOutwardPolicy:quote.separateHaulage?outwardPolicy:(quote.delivery==='collection'?'Your reserved self-collection is free.':'Your agreed UK delivery is included in the total above.'),quote.rolling)].join('\n\n');
   Object.assign(s,{readyStock:quote.stock,offerAt:new Date().toISOString(),firstDue,totalPence:total,specification,returnsAddress,returnCostEstimate,deliveryWindow,rollingEstimate:quote.rolling,paymentTimedOffer:true,separateHaulage:quote.separateHaulage,appointmentAddress:!quote.addressPromised&&(quote.separateHaulage||quote.delivery==='collection'),contract,contractHash:await textHash(contract)});notify=true;
 }else{
   if(!s.offerAt)throw Error('Issue a complete offer first');
   if(s.readyStock&&action!=='local_delivery')throw Error('Production milestones do not apply to UK ready stock.');
   const day=String(f.get('day')||'');if(!validDay(day)||day>new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'}))throw Error('Enter the actual completed date, not a future date');
   const fields:Record<string,keyof OrderState>={supplier_deposit:'supplierDepositPaid',supplier_balance:'supplierBalancePaid',inspection:'inspectionAt',shipment:'shippedAt',clearance:'clearanceAt',local_delivery:'localDeliveryAt'};
   const field=fields[action];if(!field)throw Error('Unknown order action');if(s[field])throw Error('This milestone is already recorded; corrections need individual review');
   if(action==='supplier_deposit'){if(!s.firstPaid||day<londonDay(s.firstPaid))throw Error('The supplier deposit cannot predate the verified first payment');Object.assign(s,supplierSchedule(londonDay(s.firstPaid),day,await ukHolidays(),s.rollingEstimate));notify=true;}
   if(action==='supplier_balance'&&!s.secondPaid)throw Error('Receive and verify the second customer payment before paying the supplier balance');
   if(action==='inspection'&&!s.supplierDepositPaid)throw Error('Supplier deposit must be recorded first');
   if(action==='shipment'&&!s.supplierBalancePaid)throw Error('Record the supplier 70% payment first');
   if(action==='shipment'&&s.rollingEstimate)s.estimatedUkArrival=shiftDays(day,45);
   if(action==='clearance'&&!s.shippedAt)throw Error('Shipment must be recorded first');
   if(action==='local_delivery'&&((!s.clearanceAt&&!s.readyStock)||!s.finalPaid))throw Error('Clearance and final customer payment must be verified before handover');
   (s as Record<string,unknown>)[field]=day;
   notify=true;
 }
 await saveOrder(queue,s,revision);await audit(queue,user.email,'order_'+action,{revision:revision+1,day:f.get('day')||null});
 let sent=true;if(notify){const milestone=({supplier_deposit:'Production deposit recorded',inspection:'Inspection passed',supplier_balance:'Supplier balance paid',shipment:'Shipment dispatched',clearance:'UK customs clearance confirmed',local_delivery:'Handover completed'} as Record<string,string>)[action];
 sent=await queueMail(`order-${queue}-${action==='stock_offer'?'offer':action}`,queue,row.customer_email,milestone?'Tekoto update: '+milestone: s.readyStock?'Your UK ready-stock system is available':'Your Tekoto offer and payment schedule',(milestone?milestone+' · '+String(f.get('day'))+'\n\n':'')+scheduleText(queue,s));}
 return back(sent);
 }catch(e){return json({error:e instanceof Error?e.message:'Order needs review'},409);}
}

import R from './reservation-core.cjs';
import Fit from './reservation-fit.cjs';
import reference from './reservation-fit-reference.json';
import {db} from './checkout';
export const reservationVersion:string=R.VERSION;
export const reservationPrice=(at=Date.now())=>R.offer('batch',at).total as number;
export const reservationTermsFor=(plan:string)=>R.terms(plan);
export function fitReservation(van:Record<string,unknown>):Record<string,any>|null{
 if(!van||typeof van!=='object')return null;
 const year=Number(van.years),measurements=van.measurements;
 const result=Fit.evaluate({make:van.make,model:van.model,year:Number.isInteger(year)?year:undefined,variantId:String(van.id||'').startsWith('catalogue:')?undefined:van.id,measurements},reference.rows);
 if(result.status!=='fits'||result.row.id!==van.id)return null;
 return {...result.row,modelYear:result.row.years,fitStatus:'fits',fitAcknowledged:true,fitReferenceVersion:reference.metadata.sha256};
}
export async function saveReservationWindow(attemptId:string){
 const entry=await db().prepare('SELECT t.selection_json,q.paid_at FROM checkout_attempts t JOIN live_queue_entries q ON q.attempt_id=t.id WHERE t.id=?').bind(attemptId).first<{selection_json:string;paid_at:string}>();
 if(!entry)return;const s=JSON.parse(entry.selection_json);if(![R.VERSION,R.PREVIOUS_VERSION,R.LEGACY_VERSION].includes(s.reservationOfferVersion)||s.reservationDeliveryWindow)return;
 s.reservationPaidAt=entry.paid_at;s.reservationDeliveryWindow=R.delivery(Date.parse(entry.paid_at));s.reservationScheduleAnchor=entry.paid_at;const legacy=s.reservationOfferVersion===R.LEGACY_VERSION;
 s.reservationSystemPricePence=legacy?799500:R.offer('batch',Date.parse(entry.paid_at)).total;
 s.reservationPromotion=(!legacy&&s.reservationSystemPricePence===799500)?{name:'Black Friday',savingPence:200000,reservedAt:entry.paid_at,holdUntil:R.deadline(Date.parse(entry.paid_at),7)}:null;
 s.reservationPaymentSchedule=R.schedule('batch',Date.parse(entry.paid_at),s.reservationSystemPricePence,legacy?3:7,s.reservationOfferVersion);
 await db().prepare("UPDATE checkout_attempts SET selection_json=? WHERE id=? AND json_extract(selection_json,'$.reservationDeliveryWindow') IS NULL").bind(JSON.stringify(s),attemptId).run();
}

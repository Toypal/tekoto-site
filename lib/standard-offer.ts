import { freightVersion,collectionVersion,batchVersion,stockVersion,separateFreight,namedDepot } from './product-agreement';
import { db } from './checkout';
import reference from '../public/van-dimension-reference.json';
import { shiftDays,workingDays,supplierSchedule } from './order-schedule';

export const standardSpec='Two removable Tekoto camper modules with a folding double bed and mattress, sofa and table, cabinets and storage, sink with electric tap, fresh and grey water tanks, 40 L portable fridge, portable toilet, folding shower equipment with a separate water supply, LED lighting, dry-powder extinguisher and carbon-monoxide alarm. Van and installation are not included.';
// Current reservation specification, compared with RL141 EXW proforma standard equipment.
export const reservationStandardSpec="Two removable, expandable Tekoto camper modules with steel frames, side and rear polycarbonate bifold doors, a divider between sleeping area and kitchen, vinyl flooring and LED strip lighting. External loading rails, tools and standard securing hardware are included. Living and sleeping: upholstered two-seat sofa, folding dining table, fold-out double bed with foam mattress, storage cabinets and shelves with white cabinet finish. Kitchen and washing: 40 L portable fridge, stainless-steel sink with electric tap, 30 L fresh-water tank, 40 L grey-water tank with drain valve and discharge hose, fold-away indoor shower with hose and shower head, separate shower water supply comprising two 11 L containers, and portable toilet. Safety and power: dry-powder fire extinguisher, carbon monoxide alarm and standard electrical connections. Van and installation are not included.";
export const drawingVersion=reference.version;
export const drawingBasis=`Tekoto system dimensions: combined folded size ${reference.module.length} × ${reference.module.foldedWidth} × ${reference.module.foldedHeight} mm (length × width × height); height on loading rails ${reference.module.heightOnRails} mm; expanded width ${reference.module.expandedWidth} mm; operating heights ${reference.module.heightSettings.join(' / ')} mm. Approximate installed weight ${reference.module.approximateMassKg} kg; approximately 700 kg with external loading equipment. Check your van’s clear loading space and available payload, including occupants, water and luggage. Tekoto dimension drawing: https://tekoto.com/images/system-dimensions.webp`;
export type SharedOffer={revision:string;drawing_version:string;collection_point:string;returns_address:string;return_estimate:string};
export function readSharedOffer(){return db().prepare('SELECT * FROM standard_offer_settings WHERE id=1').first<SharedOffer>();}
export function readyTerms(settings:SharedOffer|null,delivery:unknown,addressPromised=false){return !!settings&&settings.drawing_version===drawingVersion&&!!settings.returns_address&&(!addressPromised||namedDepot(settings.collection_point))&&(delivery==='delivery'||delivery==='collection');}
export function savedQuote(raw:string,code:string|null,discount:number|null){
  const s=JSON.parse(raw) as Record<string,unknown>;
  if(s.specificationVersion!=='tekoto-standard-2026-11-03'||!Array.isArray(s.selected)||s.selected.length||
     !['delivery','collection'].includes(String(s.delivery))||!['white','oak','red-brown'].includes(String(s.finish)))throw Error('This reservation needs an individual specification review.');
  if((s.promoCode||null)!==(code||null)||(code&&(discount===null||!Number.isSafeInteger(discount)||discount<=0||discount>=999500))||(!code&&discount))throw Error('The saved promotion needs review.');
  const version=s.queueTermsVersion,stock=version===stockVersion;
  if(stock!==(s.queuePlan==='stock')||(stock&&(code||discount)))throw Error('Ready-stock reservations cannot use production terms or discounts.');
  if(!['2026-11-03','2026-11-16-returns-and-cancellation','2026-11-16-three-calendar-day-offer','2026-11-17-queue-confirmation-v1',freightVersion,collectionVersion,batchVersion,stockVersion].includes(String(version)))throw Error('Check the original offer period for this reservation.');
  // The standard reservation price list is frozen for this specification version.
  const separateHaulage=separateFreight(version),addressPromised=version===freightVersion;
  const carriage=s.delivery==='delivery'&&!separateHaulage?25000:0,system=999500-(discount||0);
  return {stock,rolling:version===batchVersion,system,carriage,separateHaulage,addressPromised,total:system+carriage,finish:s.finish==='oak'?'Natural oak':s.finish==='white'?'White':'Red-brown',delivery:s.delivery,days:version==='2026-11-03'?10:3};
}
export function estimatedArrival(first:string,last:string,holidays:string[],rolling=false){
  const early=supplierSchedule(first,first,holidays,rolling).estimatedUkArrival;
  const late=supplierSchedule(last,workingDays(last,3,holidays),holidays,rolling).estimatedUkArrival;
  return early===late?early:early+' to '+late;
}
export function offerEstimate(today:string,days:number,holidays:string[],rolling=false){
  const due=shiftDays(today,days);
  return {due,window:'Estimated UK arrival: '+estimatedArrival(today,due,holidays,rolling)+' if the first payment is made by '+due+'. Collection or local delivery follows customs clearance; we will confirm the handover appointment.'};
}

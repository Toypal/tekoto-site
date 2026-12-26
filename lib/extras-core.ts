import catalogue from '../public/product-catalogue.json';
export {catalogue};
export type ExtraItem={id:string;group:string;title:string;price:number};
export type ExtraPlan={id:string;items:ExtraItem[];allocations:{stage:string;amount:number}[];acceptedAt:string;catalogueVersion:string;confirmedAt?:string;paymentId?:string};
export type ExtraStage={id:string;label:string;amount:number;baseAmount?:number;extrasAmount?:number;percent?:number;dueAt?:string};
export const formatGBP=(value:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',minimumFractionDigits:value%100?2:0,maximumFractionDigits:2}).format(value/100);
export function selectedItems(ids:string[],existing:ExtraItem[]=[]):ExtraItem[]{
 if(ids.length>catalogue.extras.length||new Set(ids).size!==ids.length)throw Error('Choose each extra only once.');
 const groups=new Set(existing.map(x=>x.group));
 return ids.map(id=>{const group=catalogue.extras.find(x=>x.options.some(o=>o.id===id)),option=group?.options.find(o=>o.id===id);
  if(!group||!option||!Number.isSafeInteger(option.price)||option.price<=0)throw Error('This extra needs a quote or is no longer available.');
  if(groups.has(group.id))throw Error('You have already selected an option for '+group.title+'.');groups.add(group.id);
  return {id,group:group.id,title:group.title+(group.options.length>1?' · '+option.title:''),price:option.price};
 });
}
// Allocate only to unpaid stages, preserving the remaining instalment proportions.
// Largest remainders allocate every penny once; previously paid amounts never change.
export function quoteExtras<T extends ExtraStage>(schedule:T[],paidIds:string[],plans:ExtraPlan[],ids:string[]){
 const existing=plans.flatMap(p=>p.items),items=selectedItems(ids,existing),total=items.reduce((s,x)=>s+x.price,0),remaining=schedule.filter(x=>x.id!=='reservation'&&!paidIds.includes(x.id));
 if(total&&!remaining.length)throw Error('Your instalments are already paid. Contact Tekoto for an extras order.');
 const weights=remaining.map(x=>x.percent||x.baseAmount||x.amount),weight=weights.reduce((s,x)=>s+x,0);
 const allocations=remaining.map((stage,i)=>({stage:stage.id,amount:total?Math.floor(total*weights[i]/weight):0,remainder:total?total*weights[i]%weight:0}));
 let pennies=total-allocations.reduce((s,x)=>s+x.amount,0);
 for(const a of [...allocations].sort((a,b)=>b.remainder-a.remainder))if(pennies>0){a.amount++;pennies--;}
 const revised=schedule.map(stage=>{const added=allocations.find(x=>x.stage===stage.id)?.amount||0;return {...stage,baseAmount:stage.baseAmount??stage.amount,extrasAmount:(stage.extrasAmount||0)+added,amount:stage.amount+added};});
 return {schedule:revised,items,allocations:allocations.map(({stage,amount})=>({stage,amount})),addedTotal:total,extrasTotal:existing.reduce((s,x)=>s+x.price,0)+total,orderTotal:revised.reduce((s,x)=>s+x.amount,0)};
}
export type PaymentPricing={baseAmount:number;extrasAmount:number;items:ExtraItem[];catalogueVersion:string};
export function savedPayment(requestJSON:string,amount:number):{payload:any;pricing:PaymentPricing}{
 const saved=JSON.parse(requestJSON),payload=saved.providerPayload??saved,pricing=saved.pricing??{baseAmount:amount,extrasAmount:0,items:[],catalogueVersion:'legacy'};
 if(!Number.isSafeInteger(pricing.baseAmount)||!Number.isSafeInteger(pricing.extrasAmount)||pricing.baseAmount<0||pricing.extrasAmount<0||pricing.baseAmount+pricing.extrasAmount!==amount)throw Error('Saved payment pricing needs review. Do not pay again.');
 return {payload,pricing};
}

// Extras ticked at the £99 reservation are only a wish list: keep priced catalogue
// options, one per group, so the account page can pre-select them for the first order payment.
export function extrasInterest(value:unknown):string[]{
 if(!Array.isArray(value))return [];
 const out:string[]=[],groups=new Set<string>();
 for(const id of value.slice(0,20)){if(typeof id!=='string')continue;const group=catalogue.extras.find(x=>x.options.some(o=>o.id===id&&Number.isSafeInteger(o.price)&&o.price>0));if(!group||groups.has(group.id))continue;groups.add(group.id);out.push(id);}
 return out;
}

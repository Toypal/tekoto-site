import {stageList,type TowerData,type Scenario,type QuoteLine,type StageId} from './types';
export const gbp=(n:number|null|undefined)=>n==null?'Pending':new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:2}).format(n);
export const usd=(n:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
export function containerComparison(manufacturePerSet=4800,freight20=3550,freight40=4680){const a={sets:2,manufacturing:manufacturePerSet*2,freight:freight20,total:manufacturePerSet*2+freight20,perSet:manufacturePerSet+freight20/2,freightPerSet:freight20/2},b={sets:4,manufacturing:manufacturePerSet*4,freight:freight40,total:manufacturePerSet*4+freight40,perSet:manufacturePerSet+freight40/4,freightPerSet:freight40/4};return {small:a,large:b,savingPerSet:a.perSet-b.perSet,shippingReduction:a.freightPerSet>0?(a.freightPerSet-b.freightPerSet)/a.freightPerSet*100:0,fourSetShippingSaving:freight20*2-freight40,extraInvestment:b.total-a.total};}
export function quantity(line:QuoteLine,s:Scenario):number|null{switch(line.basis){case 'set':return s.sets;case 'module':return s.sets*2;case 'piece':return s.handlingPieces;case 'unit_week':return s.storageBasis==='unknown'?null:(s.storageBasis==='set'?s.sets:s.sets*2)*Math.ceil(s.storageWeeks);case 'percent_sales':return s.price*s.sets/100;case 'percent_customs':return s.customsValue==null?null:s.customsValue/100;default:return 1;}}
export type CostRow={id:string;stageId:string;label:string;quoteId:string;currency:string;native:number|null;gbp:number|null;economic:number|null;inputVat:number|null;included:boolean;note:string};
export function calculate(data:TowerData,s:Scenario,mode:'approved'|'planning'='approved'){
 const missing=new Set<string>(),warnings=new Set<string>(),rows:CostRow[]=[],native:Record<string,number>={GBP:0,USD:0},rate=data.rates.find(x=>x.id===s.fxRateId),approvals=data.approvals.filter(a=>a.active===1&&a.scenarioId===s.id&&a.batchId===s.batchId);
 const convert=(n:number,currency:string)=>currency==='GBP'?n:rate?.rate?n*rate.rate:null;
 const choice:Record<string,string>=mode==='approved'?Object.fromEntries(approvals.map(a=>[a.stageId,a.quoteId])):s.quoteIds;
 const eligible=new Set<string>();
 for(const [stage,quoteId]of Object.entries(choice)){
  const q=data.quotes.find(q=>q.id===quoteId);if(!q){missing.add(stage+': quotation missing');continue;}
  if(q.status==='withdrawn'||q.status==='pending'){missing.add(stage+': commercial quote pending');continue;}
  if(q.container&&q.container!==s.container){warnings.add(q.reference+': '+q.container+' quote cannot be used for '+s.container);missing.add(stage+': incompatible container quotation');continue;}
  if(q.port&&q.port!==s.port){warnings.add('No '+s.port+' freight quote; '+q.port+' pricing not transferred');missing.add(stage+': destination rate missing');continue;}
  if(q.validUntil&&q.validUntil<new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'})){warnings.add(q.reference+' quotation expired');missing.add(stage+': quotation expired');continue;}
  if(!data.lines.some(l=>l.quoteId===q.id&&(!l.port||l.port===s.port)&&!s.excludedLines[l.id])){missing.add(stage+': quotation has no applicable priced line items');continue;}
  eligible.add(q.id);
 }
 const covered=new Map<string,string>();let known=0,economic=0,inputVat=0;
 const chosenLines=data.lines.filter(l=>eligible.has(l.quoteId)&&(!l.port||l.port===s.port)&&!s.excludedLines[l.id]);
 // Included services suppress standalone duplicates without adding a fictitious extra fee.
 const included=new Map<string,string>();for(const l of chosenLines)for(const service of l.includedServices)included.set(service,l.id);
 const serviceCount=new Map<string,number>();for(const l of chosenLines)serviceCount.set(l.service,(serviceCount.get(l.service)||0)+1);
 for(const l of chosenLines){const q=data.quotes.find(q=>q.id===l.quoteId)!,count=quantity(l,s),n=l.amount==null||count==null?null:l.amount*count;
  let note='',skip=false;
  if(included.has(l.service)&&included.get(l.service)!==l.id){skip=true;note='Included in another selected service';}
  if((serviceCount.get(l.service)||0)>1&&!skip){skip=true;note='Overlapping service; all conflicting charges excluded until one is selected';missing.add(l.service+': overlapping quotations — choose the applicable charge');warnings.add(l.label+' overlaps another selected charge');}
  if(!skip)covered.set(l.service,l.label);
  if(n==null&&!skip)missing.add(l.label+': '+(l.amount==null?'rate unknown':'billing quantity unconfirmed'));
  if(!skip&&n!=null)native[l.currency]=(native[l.currency]||0)+n;
  const value=n==null?null:convert(n,l.currency);if(n!=null&&value==null&&!skip)missing.add('Dated USD → GBP exchange rate');
  let vat:number|null=0,cash=value,econ=value;
  if(l.currency==='GBP'&&value!=null&&!skip){if(l.vat==='unknown'){vat=null;missing.add(l.label+': VAT treatment unconfirmed');}else if(l.vatRate!=null){vat=l.vat==='included'?value-value/(1+l.vatRate/100):value*l.vatRate/100;if(l.vat==='excluded')cash=value+vat;econ=s.vatRecoverable==='yes'?l.vat==='included'?value-vat:value:cash;if(s.vatRecoverable==='unknown'&&vat>0)missing.add('Input VAT recovery entitlement');}}
  if(q.stageId==='finance'&&s.financeAllocationSets==null)missing.add('Finance package allocation / contractual VAT total');
  if(q.stageId==='finance'&&econ!=null&&s.financeAllocationSets){econ=econ/s.financeAllocationSets*s.sets;note='Economic cost allocated across '+s.financeAllocationSets+' sets; cash commitment shown in full';}
  if(!skip&&cash!=null)known+=cash;if(!skip&&econ!=null)economic+=econ;if(!skip&&vat!=null)inputVat+=vat;
  rows.push({id:l.id,stageId:q.stageId,label:l.label,quoteId:q.id,currency:l.currency,native:n,gbp:skip?0:cash,economic:skip?0:econ,inputVat:vat,included:skip,note});
 }
 // Required commercial coverage. Factory freight includes the physical factory-to-port journey,
 // but scope remains an explicit unresolved action until confirmed in writing.
 for(const stage of ['manufacturing','ocean','terminal','customs','haulage','finance','payment'])if(!choice[stage])missing.add(stage+': '+(mode==='approved'?'no approved provider':'no priced quotation'));
 if(s.warehouse!=='direct'){if(!choice.stripping)missing.add('Container collection / stripping quotation');if(!choice.stockholding)missing.add('Stockholding quotation');}else missing.add('Direct fulfilment feasibility and destination handling');
 for(const service of ['origin_transport','export_clearance','forwarder','cargo_insurance',...(s.warehouse==='direct'?[]:['stripping','storage','warehouse_insurance'])])if(!covered.has(service)&&!included.has(service))missing.add(service.replaceAll('_',' ')+': service cost / inclusion not confirmed');
 if(!covered.has('cargo_insurance')&&!included.has('cargo_insurance'))missing.add('Cargo insurance / freight inclusions not yet costed');
 if(mode==='planning'&&s.haulageAllowance!=null&&!choice.haulage){const allowance=s.haulageAllowance*s.sets;rows.push({id:'allowance-haulage',stageId:'haulage',label:'Internal delivery / unloading allowance',quoteId:'',currency:'GBP',native:allowance,gbp:allowance,economic:allowance,inputVat:null,included:false,note:'Planning allowance, NOT a supplier quote'});known+=allowance;economic+=allowance;native.GBP+=allowance;missing.add('Customer haulage allowance needs a verified quote');}
 if(!s.unloadingIncluded&&!choice.unloading)missing.add('Separate customer unloading quote');
 const duty=s.dutyRate==null||s.customsValue==null?null:s.customsValue*s.dutyRate/100;if(duty==null)missing.add('Verified duty rate and customs value');
 const importVat=s.importVatRate==null||s.customsValue==null||duty==null||s.importVatAdditions==null?null:(s.customsValue+duty+s.importVatAdditions)*s.importVatRate/100;if(importVat==null)missing.add('Import VAT rate / broker-confirmed incidental costs to destination');
 if(s.importVatMode==='unknown')missing.add('PVA or cash import VAT arrangements');if(s.vatRecoverable==='unknown')missing.add('VAT recovery entitlement');
 if(duty!=null){known+=duty;economic+=duty;rows.push({id:'duty',stageId:'customs',label:'Customs duty · entered valuation',quoteId:'',currency:'GBP',native:duty,gbp:duty,economic:duty,inputVat:0,included:false,note:'Uses explicitly entered rate and customs valuation'});}
 if(importVat!=null){const cash=s.importVatMode==='pva'?0:s.importVatMode==='pay'?importVat:null;if(cash==null)missing.add('Import VAT cash treatment');else known+=cash;if(s.vatRecoverable==='no')economic+=importVat;rows.push({id:'import-vat',stageId:'customs',label:'Import VAT',quoteId:'',currency:'GBP',native:importVat,gbp:cash,economic:s.vatRecoverable==='no'?importVat:0,inputVat:s.vatRecoverable==='yes'?importVat:null,included:false,note:s.importVatMode==='pva'?'PVA: accounted for on VAT return; no border cash outflow assumed':'Import VAT is distinct from recoverable economic cost'});}
 const open=data.actions.filter(a=>a.batchId===s.batchId&&a.status!=='resolved');for(const a of open)if(a.priority==='critical')missing.add(a.title);
 const grossSales=s.price*s.sets,netSales=s.salesVatRate==null?null:grossSales/(1+s.salesVatRate/100);if(netSales==null)missing.add('Applicable sales VAT rate');
 const inland=rows.filter(r=>['haulage','unloading'].includes(r.stageId)&&!r.included).reduce((n,r)=>n+(r.economic||0),0),complete=missing.size===0;
 return {mode,rows,native,knownCash:known,knownEconomic:economic,inputVat,duty,importVat,missing:[...missing],warnings:[...warnings],complete,grossSales,netSales,landedPartial:(economic-inland)/s.sets,deliveredPartial:economic/s.sets,investment:complete?known:null,contribution:complete&&netSales!=null?netSales-economic:null,approvedCount:approvals.length,outstanding:open.length,rate,eligible:[...eligible]};
}
export function cashflow(data:TowerData,s:Scenario){
 const events:{id:string;date:string;label:string;amount:number;estimated:boolean}[]=[],missing:string[]=[],rate=data.rates.find(r=>r.id===s.fxRateId);
 const convert=(n:number,currency:string,actual?:number|null)=>actual!=null?actual:currency==='GBP'?n:rate?n*rate.rate:null;
 for(const m of data.milestones.filter(x=>x.batchId===s.batchId&&x.scenarioId===s.id)){
  const actual=data.actualPayments.filter(p=>p.milestoneId===m.id&&p.batchId===s.batchId&&p.status==='paid');let paidNative=0;
  for(const p of actual){const value=p.currency==='GBP'?p.amount:p.gbpAmount;if(value==null){missing.push('Actual '+m.label+': GBP bank amount / dated FX required');continue;}paidNative+=p.currency===m.currency?p.amount:0;events.push({id:p.id,date:p.paidAt,label:m.label+' · verified record',amount:(m.kind==='outflow'?-1:1)*value,estimated:false});}
  const remaining=m.amount==null?null:Math.max(0,m.amount-paidNative);
  if(remaining===0)continue;if(!m.dueDate||remaining==null){missing.push(m.label+': date or amount pending');continue;}
  const value=convert(remaining,m.currency);if(value==null){missing.push(m.label+': dated FX required');continue;}events.push({id:m.id,date:m.dueDate,label:m.label+' · planned',amount:(m.kind==='outflow'?-1:1)*value,estimated:true});
 }
 for(const r of data.customerReceipts.filter(r=>r.batchId===s.batchId))events.push({id:r.id,date:r.paidAt.slice(0,10),label:'Customer #'+r.queue+' · '+r.stage,amount:r.amount/100,estimated:false});
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));let cumulative=0,minimum=0,firstOut:string|undefined,recovery:string|undefined;
 const points=events.map(e=>{cumulative+=e.amount;minimum=Math.min(minimum,cumulative);if(e.amount<0&&!firstOut)firstOut=e.date;if(firstOut&&cumulative>=0&&minimum<0&&!recovery)recovery=e.date;return {...e,cumulative};});
 const cost=calculate(data,s,'planning');
 for(const stage of stageList.map(x=>x[0])){const needed=cost.rows.filter(r=>r.stageId===stage&&!r.included).reduce((n,r)=>n+(r.gbp||0),0),planned=data.milestones.filter(m=>m.scenarioId===s.id&&m.kind==='outflow'&&m.stageId===stage).reduce((n,m)=>n+(m.amount==null?0:convert(m.amount,m.currency)||0),0);if(needed>planned+.01)missing.push(stage+': '+gbp(needed-planned)+' cost has no payment milestone');}
 if(!cost.complete)missing.push('Cost model is incomplete; funding and recovery figures are partial');
 return {complete:missing.length===0,points,peak:Math.abs(minimum),ending:cumulative,recovery,cycleDays:firstOut&&recovery?Math.round((Date.parse(recovery)-Date.parse(firstOut))/86400000):null,missing};
}
export function stageStatus(data:TowerData,s:Scenario,id:StageId){const approval=data.approvals.find(a=>a.active===1&&a.scenarioId===s.id&&a.stageId===id),quote=data.quotes.find(q=>q.id===(approval?.quoteId||s.quoteIds[id])),gaps=data.actions.filter(a=>a.stageId===id&&a.status!=='resolved');return {approval,quote,gaps,status:approval?'approved':quote?.status==='quoted'||quote?.status==='indicative'||data.quotes.some(q=>q.stageId===id&&['quoted','indicative'].includes(q.status))?'quoted':id==='payment'?'internal':'missing',supplier:approval?data.suppliers.find(x=>x.id===quote?.supplierId)?.name||'Approved provider':'Not approved'};}

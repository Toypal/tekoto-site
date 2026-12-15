/* Preliminary UK dimensional screen. Millimetres; never a final fit certificate. */
window.TekoToVanFit=(()=>{
 const REQUIRED={floor:2800,foldedWidth:1300,loadingHeight:1750,expandedWidth:1780,operatingHeight:1860,massKg:580};
 const SOURCES={
  stellantis:'https://business.citroen.co.uk/content/dam/citroen/uk/b2c/tools/brochure/pdf/van-range/e-relay-and-relay-price-specifications.pdf',
  ford:'https://www.ford.co.uk/content/dam/guxeu/uk/documents/brochures/cars/BRO-transit_van_25.5MY.pdf',
  nissan:'https://www.nissan.co.uk/vehicles/new-vehicles/nissan-interstar/dimensions.html',
  maxus:'https://saicmaxus.co.uk/wp-content/uploads/2023/03/MAXUS_Brochure_DELIVER9_HM_26102023.pdf',
  maxusEv:'https://saicmaxus.co.uk/wp-content/uploads/2023/03/MAXUS_eDELIVER9_Spec_Brochure_2024_MY24_050624.pdf',
  vw:'https://www.volkswagen-vans.co.uk/idhub/content/dam/onehub_nfz/importers/gb/downloads/brochures/crafter/crafter_panel_van-brochure.pdf',
  iveco:'https://www.iveco.com/uk/-/media/IVECOdotcom/docs/brochure/my2024/daily2.pdf?rev=-1'
 };
 const bodyCode=body=>({length:(body.match(/\bL[234]\b/)||[])[0],roof:(body.match(/\bH[23]\b/)||[])[0]||(/super-high/i.test(body)?'H3':/high roof/i.test(body)?'H2':null)});
 function profile(v,body){
  const {length,roof}=bodyCode(body);let p=null,reason='';
  if(['Citroën|Relay','Citroën|ë-Relay','Fiat|Ducato','Fiat|E-Ducato','Peugeot|Boxer','Peugeot|E-Boxer','Vauxhall|Movano','Vauxhall|Movano Electric','Toyota|Proace Max','Toyota|Proace Max Electric'].includes(v.make+'|'+v.model)&&length&&roof){p={floor:{L2:3120,L3:3705,L4:4070}[length],rearWidth:1562,rearHeight:roof==='H3'?2030:1790,interiorWidth:1870,archWidth:1422,interiorHeight:roof==='H3'?2172:1932,source:v.source};reason=roof==='H2'?'H2 has only 40 mm rear-height clearance and 22 mm above the 1,910 mm operating setting; physical measurement is required.':'';}
  else if(v.make==='Ford'&&length&&roof){p={floor:{L2:3083,L3:3533,L4:4256}[length],rearWidth:1565,rearHeight:roof==='H2'?1748:1887,interiorWidth:1784,archWidth:length==='L4'?null:1392,interiorHeight:roof==='H3'?2025:null,source:SOURCES.ford};reason='Ford dimensions vary with drive and axle. The H2 rear opening is 1,648–1,748 mm; L4 dual-rear-wheel arch clearance is 1,154 mm. The 1,784 mm maximum interior width gives just 4 mm nominal expansion clearance.';}
  else if(v.make==='Nissan'&&length&&roof){p={floor:{L2:3225,L3:3855}[length],rearWidth:1521,rearHeight:1755,interiorWidth:1789,archWidth:1380,interiorHeight:roof==='H3'?2138:1885,source:SOURCES.nissan};reason='Only 5 mm nominal rear-height and 9 mm maximum-width clearance; inspect the actual door and side-wall shape.';}
  else if(v.make==='Maxus'&&length&&roof){const electric=v.electric;p={floor:electric?(length==='L2'?3019:3413):3413,rearWidth:electric?null:1570,rearHeight:electric?null:roof==='H2'?null:1846,interiorWidth:1800,archWidth:1366,interiorHeight:electric?(roof==='H3'?2019:1802):(roof==='H3'?2019:null),source:electric?SOURCES.maxusEv:SOURCES.maxus};reason='Drive versions change loading height. An H2 may have a rear opening below 1,750 mm; maximum interior width is only 20 mm above expanded module width. The electric brochure does not establish the clear rear aperture.';}
  else if(v.make==='Iveco'&&length&&roof){p={floor:{L2:3130,L3:3540,L4:4680}[length],rearWidth:1530,rearHeight:roof==='H3'?2000:1800,interiorWidth:1800,archWidth:null,interiorHeight:roof==='H3'?2100:1900,source:SOURCES.iveco};reason='Wheel-arch spacing and axle version must be checked; maximum width is only 20 mm above expanded module width.';}
  else if((v.make==='Volkswagen'||v.make==='MAN')&&roof){p={floor:/medium|standard/i.test(body)?3201:/maxi|extra-long/i.test(body)?4606:4051,rearWidth:1552,rearHeight:1840,interiorWidth:1832,archWidth:null,interiorHeight:roof==='H3'?2089:1861,source:v.source};reason='CR50/TGE twin-wheel and rear-drive versions can have narrower wheel-arch gaps or a 1,740 mm rear opening. The high roof can be only 1 mm above the lowest operating setting.';}
  return {p,reason};
 }
 function evaluate(v,body){
  if(!v||!body||body==='Exact body size to be confirmed')return {status:'review',title:'Measurements needed',reasons:['Select the exact van body and model year before a fit decision.'],source:v?.source||null,levels:[]};
  const {p,reason}=profile(v,body);if(!p)return {status:'review',title:'Manufacturer dimensions needed',reasons:['This model or body variant does not yet have enough verified UK measurements for automatic screening.'],source:v.source,levels:[]};
  const checks=[['floor','load-floor length',REQUIRED.floor],['rearWidth','clear rear-door width',REQUIRED.foldedWidth],['rearHeight','clear rear-door height with guide rails',REQUIRED.loadingHeight],['interiorWidth','maximum interior width',REQUIRED.expandedWidth],['archWidth','wheel-arch passage',REQUIRED.foldedWidth],['interiorHeight','lowest operating height',REQUIRED.operatingHeight]];
  const failures=checks.filter(([key,,minimum])=>p[key]!=null&&p[key]<minimum).map(([key,label,minimum])=>`${label}: ${p[key]} mm; at least ${minimum} mm needed`);
  const unknown=checks.filter(([key])=>p[key]==null).map(([,label])=>label);
  const tight=checks.filter(([key,,minimum])=>p[key]!=null&&p[key]>=minimum&&p[key]-minimum<50).map(([key,label,minimum])=>`${label}: only ${p[key]-minimum} mm nominal clearance`);
  const levels=[1860,1910,1960].map(height=>({height,nominal:p.interiorHeight==null?null:p.interiorHeight>=height}));
  const status=failures.length?'excluded':unknown.length||tight.length||reason?'review':'screened';
  return {status,title:status==='excluded'?'Published dimensions do not meet the loading or operating minimum':status==='screened'?'Preliminary dimensional match — not a final fit approval':'Promising size, but physical review required',reasons:[...failures,...tight,...unknown.map(x=>`${x}: not confirmed`),reason].filter(Boolean),source:p.source,dimensions:p,levels};
 }
 return {REQUIRED,SOURCES,evaluate};
})();

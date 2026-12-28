/* Registration data identifies a vehicle; only the approved workbook decides fit. */
(function(root){'use strict';
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
function normalizeRegistration(value){return String(value||'').toUpperCase().replace(/\s+/g,'')}
function validRegistration(value){return /^[A-Z0-9]{2,7}$/.test(normalizeRegistration(value))&&/[A-Z]/.test(value)&&/[0-9]/.test(value)}
function makeName(value){const n=normal(value);return ({MERCEDES:'MERCEDES BENZ',VW:'VOLKSWAGEN'})[n]||n}
function suggest(vehicle,rows){
 const make=makeName(vehicle.make),model=normal(vehicle.model),year=Number(vehicle.year),body=model.match(/\bL([1-5])\s*H([1-4])\b/),bodyCode=body?'L'+body[1]+'H'+body[2]:null;
 const pairs=[...new Map(rows.filter(r=>makeName(r.make)===make).map(r=>[r.make+'|'+r.model,r])).values()];
 // Prefer the longest whole model name. TRANSIT CUSTOM must never become TRANSIT.
 const matches=pairs.filter(r=>model===normal(r.model)||model.startsWith(normal(r.model)+' ')).sort((a,b)=>normal(b.model).length-normal(a.model).length);
 const chosen=matches[0];
 if(!chosen)return {modelKey:null,year:Number.isInteger(year)&&year>1900?year:null,variantId:null,bodyCode};
 const suffix=model.slice(normal(chosen.model).length).trim();
 if(/^(CUSTOM|CONNECT|COURIER|TOURNEO|CITY|COMPACT|KOMBI)\b/.test(suffix))return {modelKey:null,year:Number.isInteger(year)?year:null,variantId:null,bodyCode};
 let candidates=rows.filter(r=>r.make===chosen.make&&r.model===chosen.model&&year>=r.yearFrom&&year<=r.yearTo);
 if(bodyCode){candidates=candidates.filter(r=>normal(r.body).replace(/ /g,'').includes(bodyCode));if(!candidates.length)return {modelKey:null,year:Number.isInteger(year)?year:null,variantId:null,bodyCode};}
 const drive=model.match(/\b(FWD|RWD|AWD|4WD)\b/);
 if(drive)candidates=candidates.filter(r=>normal(r.drive)===(drive[1]==='4WD'?'AWD':drive[1]));
 // A model name alone cannot prove length/roof height, even when every listed large van fits.
 return {modelKey:chosen.make+'|'+chosen.model,year:Number.isInteger(year)&&year>1900?year:null,bodyCode,variantId:bodyCode&&candidates.length===1?candidates[0].id:null};
}
const api={normal,normalizeRegistration,validRegistration,suggest};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TekotoRegistration=api;
})(typeof window==='undefined'?{}:window);

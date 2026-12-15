/* Exact reproduction of the website workbook's catalogue consensus and four-dimension fallback. */
(function(root){'use strict';
const MIN={doorHeight:1740,doorWidth:1320,archGap:1320,loadLength:2800};
function evaluate(input,rows){
 const measures=input.measurements||{},values=Object.keys(MIN).map(k=>measures[k]);
 if(values.every(v=>typeof v==='number'&&Number.isFinite(v))){if(values.some(v=>v<=0))return {status:'measurements',title:'Check the measurements.',canContinue:false};const fits=Object.keys(MIN).every(k=>measures[k]>=MIN[k]);return {status:fits?'fits':'does_not_fit',title:fits?'It fits.':'This van does not fit.',canContinue:fits,basis:'Four clear measurements',row:{id:'measured:'+Object.keys(MIN).map(k=>measures[k]).join('-'),make:input.make||'',model:input.model||'Your van',years:input.year?String(input.year):'',variant:'Measured clear space',verdict:fits?'Fits':'Does not fit',measurements:{...measures},basis:'Four clear measurements',minimums:{...MIN}}};}
 if(!input.make||!input.model)return {status:input.unlisted?'measurements':'not_selected',title:input.unlisted?'Check your van’s clear space.':'Choose your van.',canContinue:false};
 if(input.otherYear)return {status:'measurements',title:'Check your van’s clear space.',text:'Enter the four clear measurements below for a fit result.',canContinue:false};
 if(!Number.isInteger(input.year))return {status:'need_year',title:'Choose the build year.',canContinue:false};
 const matches=rows.filter(r=>r.make===input.make&&r.model===input.model&&input.year>=r.yearFrom&&input.year<=r.yearTo&&(!input.variantId||r.id===input.variantId));
 if(!matches.length)return {status:'measurements',title:'Check your van’s clear space.',text:'Enter the four clear measurements below for a fit result.',canContinue:false};
 const results=[...new Set(matches.map(r=>r.result))];
 if(results.length!==1)return {status:'select_variant',title:'Choose your exact version.',text:'These versions have different fit results.',canContinue:false,matches};
 if(results[0]==='MEASUREMENTS REQUIRED')return {status:'measurements',title:'Complete the measurements for this version.',text:'Enter the four clear measurements below for a fit result.',canContinue:false,matches};
 const fits=results[0]==='FITS';const row=matches.length===1?{...matches[0],years:String(input.year)}:{...matches[0],id:'catalogue:'+input.make+':'+input.model+':'+input.year+':'+results[0],years:String(input.year),variant:'All listed versions for this year',sourceRows:matches.map(r=>r.sourceRow)};
 return {status:fits?'fits':'does_not_fit',title:fits?'It fits.':'This version does not fit.',text:fits?'Your selected van meets the Tekoto fit criteria.':'Choose another van version to check it.',canContinue:fits,row,matches};
}
const api={evaluate,minimums:MIN};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TekotoVanFit=api;
})(typeof window==='undefined'?{}:window);

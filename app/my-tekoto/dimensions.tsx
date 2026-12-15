import {screenVan} from '../../lib/van-screen';
import {catalogue,lookupVanFit} from '../../lib/vehicle-fit';

export default function Dimensions({van}:{van:Record<string,unknown>}) {
 const profile=lookupVanFit(van);
 const fit=screenVan(van);
 const mm=(v:number)=>v.toLocaleString('en-GB');
 return <div className="dimension-guide">
   <p><strong>Your van:</strong> {[van.make,van.model,van.modelYear,van.body].filter(Boolean).join(' ')||'Check your actual vehicle below'}.</p>
   <p>{profile ? (profile.result==='fits'?'It fits this factory body.':'Fits on paper.')+' '+(profile.check || profile.detail) : fit.status==='screened'?'The published figures passed our initial check.':'The model details alone do not confirm a fit.'} Measure your own van with flooring, lining and door fittings in place. You don’t need to enter or upload your measurements.</p>
   <a href="/images/system-dimensions.webp" target="_blank" rel="noopener noreferrer"><img src="/images/system-dimensions.webp" alt="Tekoto module drawing: folded, expanded and top views"/><span>Open the full-size dimension drawing ↗</span></a>
   <ul>{catalogue.checklist.map(item=><li key={item}>{item}</li>)}</ul>
   {!profile&&fit.dimensions&&<details><summary>Compare published dimensions for your model year</summary><dl>{Object.entries(fit.dimensions).map(([key,value])=><div key={key}><dt>{({floor:'Load-floor length',rearWidth:'Rear-door width',rearHeight:'Rear-door height',interiorWidth:'Interior width',archWidth:'Wheel-arch passage',interiorHeight:'Interior height'} as Record<string,string>)[key]}</dt><dd>{value==null?'Not established':mm(value)+' mm'}</dd></div>)}</dl>{fit.source&&<a href={fit.source.url} target="_blank" rel="noopener noreferrer">Manufacturer reference · {fit.source.edition}</a>}</details>}
   <p>If anything falls short or you’re unsure, <a href="mailto:info@tekoto.com?subject=Tekoto%20van%20dimension%20check">ask us about the fit</a> before confirming or paying.</p>
 </div>;
}

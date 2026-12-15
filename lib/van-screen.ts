import reference from "../public/van-dimension-reference.json";

export function screenVan(van: Record<string, unknown>) {
  const source=reference.sources.find(row=>row.make===van.make&&(row.models as string[]).includes(String(van.model)));
  const year=Number(van.modelYear), body=String(van.body||"");
  const length=body.match(/\bL([234])\b/)?.[1], roof=body.match(/\bH([23])\b/)?.[1];
  let dimensions: Record<string,number|null>|null=null;
  if(source&&(source.modelYears as number[]).includes(year)&&length&&roof&&source.profile==="stellantis"&&!(length==="2"&&(roof==="3"||!["Relay","Ducato","Boxer","Movano"].includes(String(van.model)))))dimensions={floor:({2:3120,3:3705,4:4070} as Record<string,number>)[length],rearWidth:1562,rearHeight:source.rearHeightVerified?(roof==="3"?2030:1790):null,interiorWidth:1870,archWidth:1422,interiorHeight:roof==="3"?2172:1932};
  if(source&&(source.modelYears as number[]).includes(year)&&length&&roof&&source.profile==="interstar"&&["2","3"].includes(length)&&!(length==="2"&&roof==="3"))dimensions={floor:length==="2"?3225:3855,rearWidth:1521,rearHeight:1755,interiorWidth:1789,archWidth:1380,interiorHeight:roof==="3"?2138:1885};
  const meets=!!dimensions&&Object.entries(reference.minimum).every(([key,min])=>dimensions![key]!=null&&dimensions![key]!>=min);
  return {status:meets?"screened":"review",version:reference.version,source:source||null,dimensions,modelYear:Number.isInteger(year)?year:null};
}

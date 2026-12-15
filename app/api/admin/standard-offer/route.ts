import { owner,csrfOkay } from '../../../../lib/admin';
import { db,json } from '../../../../lib/checkout';
import { drawingVersion } from '../../../../lib/standard-offer';
import { freightEstimate,namedDepot } from '../../../../lib/product-agreement';
export async function POST(request:Request){
 if(!await owner())return json({error:'Owner sign-in required'},403);
 if(!csrfOkay(request))return json({error:'Invalid origin'},403);
 const f=await request.formData(),read=(key:string)=>String(f.get(key)||'').trim();
 const dest=read('returns_address'),point=read('collection_point');
 if((point&&!namedDepot(point))||!dest||[point,dest].some(s=>s.length>750)||read('verified')!=='on'||read('drawing')!==drawingVersion)return json({error:'Confirm the current specification and returns address. A collection address is optional; if entered for an earlier reservation, include its postcode.'},400);
 const values=[crypto.randomUUID(),drawingVersion,point,dest,freightEstimate];
 const previous=read('revision');
 const result=previous?await db().prepare('UPDATE standard_offer_settings SET revision=?,drawing_version=?,collection_point=?,returns_address=?,return_estimate=? WHERE id=1 AND revision=?').bind(...values,previous).run():await db().prepare('INSERT INTO standard_offer_settings(id,revision,drawing_version,collection_point,returns_address,return_estimate) VALUES(1,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(...values).run();
 if(!result.meta.changes)return json({error:'Settings changed; refresh before saving.'},409);
 return Response.redirect(new URL('/admin?defaults=saved#standard-offer',request.url),303);
}

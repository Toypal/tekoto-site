import {env} from 'cloudflare:workers';
import {createVehicleService} from '../../../lib/vehicle-service.cjs';
import {rateLimit,reply} from '../../../lib/brochure';
let service:ReturnType<typeof createVehicleService>|null=null;
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply({message:'Invalid request.'},403);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return reply({message:'Invalid request.'},415);
 const raw=await request.text();if(raw.length>256)return reply({message:'Invalid request.'},413);
 let data;try{data=JSON.parse(raw)}catch{return reply({message:'Invalid request.'},400)}
 if(!data||typeof data.registration!=='string')return reply({message:'Enter a registration.'},400);
 try{
  if(!await rateLimit(request,'vehicle',12,60000))return reply({message:'Please wait a moment before checking again.'},429);
  if(!service){if(!env.TEKOTO_VEHICLE_CONFIG_JSON)throw Error();service=createVehicleService(JSON.parse(env.TEKOTO_VEHICLE_CONFIG_JSON.replace(/[\r\n\t]+/g,'')));}
  const result=await service.lookup(data.registration);return reply(result.body as object,result.status);
 }catch{return reply({message:'Registration lookup is temporarily unavailable. Choose your van below.'},503)}
}

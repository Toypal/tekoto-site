import {owner,csrfOkay} from '../../../../lib/admin';
import {validateMetaExport,importMetaLeads} from '../../../../lib/meta-leads';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:Request){
 const user=await owner();if(!user)return reply({message:'Administrator sign-in required.'},401);if(!csrfOkay(request))return reply({message:'Invalid request origin.'},403);
 if(Number(request.headers.get('content-length')||0)>1100000)return reply({message:'Choose a file smaller than 1 MB.'},413);
 try{const data=await request.formData(),file=data.get('file');if(!file||typeof file==='string'||file.size>1000000||!file.size)return reply({message:'Choose a Meta CSV or TSV export smaller than 1 MB.'},400);
 const bytes=new Uint8Array(await file.arrayBuffer()),decoder=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8',leads=validateMetaExport(new TextDecoder(decoder).decode(bytes));
 return reply(await importMetaLeads(leads,user.email,file.name));
 }catch(e){return reply({message:e instanceof Error&&/export|Meta|row |Import up to|No Meta|quotation/.test(e.message)?e.message:'The import could not be completed. Please try again.'},400)}
}

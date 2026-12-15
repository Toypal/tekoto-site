import {launchTools,launchToolOwner,callLaunchTool} from '../../lib/launch-tools';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
 const raw=await request.text();if(raw.length>1000000)return json({error:'Request too large'},413);
 let message:any;try{message=JSON.parse(raw)}catch{return json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid JSON'}},400)}
 const result=(data:unknown)=>json({jsonrpc:'2.0',id:message.id??null,result:data});
 if(message.method==='server/discover')return result({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
 if(message.method==='tools/list')return result({tools:launchTools});
 if(message.method!=='tools/call')return json({jsonrpc:'2.0',id:message.id??null,error:{code:-32601,message:'Unsupported method'}});
 if(!launchToolOwner(request.headers))return json({jsonrpc:'2.0',id:message.id??null,error:{code:-32001,message:'Verified Tekoto Site owner required'}},403);
 try{return result({content:[{type:'text',text:JSON.stringify(await callLaunchTool(message.params?.name,message.params?.arguments||{},request.headers.get('oai-authenticated-user-email')||'Tekoto owner'))}]})}
 catch{return result({isError:true,content:[{type:'text',text:'Connection check failed. Check the approved source and bounded data; no campaign was enabled.'}]})}
}

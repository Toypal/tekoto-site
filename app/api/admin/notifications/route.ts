import {owner,csrfOkay} from '../../../../lib/admin';
import {notifications,markNotificationRead} from '../../../../lib/admin-notifications';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
export async function GET(){const user=await owner();if(!user)return json({message:'Administrator sign-in required.'},401);return json(await notifications(user.email));}
export async function POST(request:Request){
 const user=await owner();if(!user)return json({message:'Administrator sign-in required.'},401);if(!csrfOkay(request))return json({message:'Request not allowed.'},403);
 let data:unknown;try{data=await request.json()}catch{return json({message:'Invalid request.'},400)}
 if(!data||typeof data!=='object'||!('id' in data)||typeof data.id!=='string'||data.id.length>250)return json({message:'Invalid notification.'},400);
 await markNotificationRead(user.email,data.id);return json(await notifications(user.email));
}

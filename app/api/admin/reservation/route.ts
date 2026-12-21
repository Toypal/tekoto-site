import {owner,csrfOkay,audit} from '../../../../lib/admin';
import {json} from '../../../../lib/checkout';
import {account,payments,progress,saveAccount,reservationReceipt} from '../../../../lib/reservation-account';
import {queueMail} from '../../../../lib/mail-jobs';
export async function POST(request:Request){
 const user=await owner();if(!user)return json({error:'Owner sign-in required'},403);if(!csrfOkay(request))return json({error:'Invalid origin'},403);
 const f=await request.formData(),queue=Number(f.get('queue')),a=await account(queue);if(!a)return json({error:'Reservation not found'},404);
 try{
 if(f.get('action')==='receipt'){await reservationReceipt(queue,a.attempt_id,a.customer_email,true);}
 else if(f.get('action')==='update'){
  if(Number(f.get('revision'))!==a.revision)throw Error('Customer record changed. Refresh first.');
  const fulfilment=String(f.get('fulfilment')),note=String(f.get('note')||'').trim();
  if(!['Reserved','Production','Inspection','Dispatched','UK arrival','Ready for delivery','Delivered'].includes(fulfilment)||note.length>1500)throw Error('Invalid customer update');
  if(['Ready for delivery','Delivered'].includes(fulfilment)&&!progress(a.state,await payments(queue)).complete)throw Error('All system payments must be verified before delivery.');
  if(a.refund_status||a.refund_requested_at)throw Error('This record has a cancellation or refund hold.');
  const onTrack=!a.state.revisedDate&&!progress(a.state,await payments(queue)).missed;
  await saveAccount(a,{...a.state,fulfilment,note});await audit(queue,user.email,'reservation_progress',{fulfilment,note,revision:a.revision+1});
  await queueMail('reservation-'+queue+'-progress-'+(a.revision+1),queue,a.customer_email,'Your Tekoto camper kit update: '+fulfilment,['Your Tekoto camper kit has a new status: '+fulfilment+'.',...(note?[note]:[]),...(onTrack?['Your payment deadlines and original delivery estimate remain unchanged.']:[])].join('\n\n'),{hi:a.customer_name,action:['View your account','https://tekoto.com/my-tekoto']});
 }else throw Error('Unknown action');
 return Response.redirect(new URL('/admin#queue-'+queue,request.url),303);
 }catch(e){return json({error:e instanceof Error?e.message:'Customer update needs review'},409)}
}

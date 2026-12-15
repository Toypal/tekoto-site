import {queueMail} from './mail-jobs';
export type SupportTicket={id:string;name:string;email:string;queue_number:number|null;topic:string;message:string;created_at:string};
export async function notifySupportOwner(ticket:SupportTicket){
 const reference='TK-'+ticket.id.slice(0,8).toUpperCase(),call=ticket.topic==='Call request';
 const body=['Reference: '+reference,'Name: '+ticket.name,'Email: '+ticket.email,ticket.queue_number?'Customer queue: '+ticket.queue_number:'',ticket.message,'Received: '+ticket.created_at,'Manage this request: https://tekoto.com/admin/support'].filter(Boolean).join('\n');
 return queueMail('support-owner-'+ticket.id,0,'info@tekoto.com','Tekoto '+(call?'call request':'support question')+' — '+ticket.name,body);
}

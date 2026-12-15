import {requireAdminUser} from '../../../lib/admin-auth';
import {isOwner} from '../../../lib/admin';
import {ReservationView} from '../../my-tekoto/reservation-card';
import {productContract,type Account,type AccountRow,type Payment} from '../../../lib/reservation-account';
import R from '../../../lib/reservation-core.cjs';
import '../../my-tekoto/portal.css';
export const dynamic='force-dynamic';
export const metadata={title:'Customer account preview · Tekoto',robots:{index:false,follow:false}};
export default async function Preview({searchParams}:{searchParams?:Promise<{paid?:string}>}={}){
 const user=await requireAdminUser('/admin/reservation-preview');if(!isOwner(user))return <main>Owner sign-in required.</main>;
 const count=Math.min(4,Math.max(0,Number((await searchParams)?.paid)||0));
 const paidAt=new Date().toISOString(),state:Account={version:R.VERSION,paidAt,window:R.delivery(Date.parse(paidAt)),schedule:R.schedule('batch',Date.parse(paidAt)),contract:productContract(paidAt),contractHash:'preview',fulfilment:'Reserved'};
 if(count)state.acceptedAt=paidAt;
 const paid:Payment[]=state.schedule.slice(1,1+count).map(stage=>({id:'preview-'+stage.id,queue_number:0,stage:stage.id,provider:'stripe',amount:stage.amount,status:'paid',request_json:'{}',provider_reference:null,checkout_url:null,provider_payment_id:'PREVIEW · NO PAYMENT TAKEN',created_at:paidAt,expires_at:stage.dueAt!,paid_at:paidAt}));
 const a:AccountRow&{state:Account}={queue_number:0,attempt_id:'preview',state_json:JSON.stringify(state),state,revision:0,customer_name:'Tekoto customer',customer_email:'preview@example.invalid',refund_status:null,refund_requested_at:null,selection_json:JSON.stringify({van:{make:'Ford',model:'Transit',modelYear:2019,body:'L3H3'},queueTermsSnapshot:R.terms()})};
 return <main className="portal-page"><header className="portal-header"><a className="portal-brand" href="/">Tekoto</a><a href="/admin">Back to administration</a></header><div className="reservation-preview-controls"><p>Preview payment stages · no real payment can be made here</p><div>{['Reserved','First 20% paid','25% paid','35% paid','Paid in full'].map((label,i)=><a key={label} href={'/admin/reservation-preview?paid='+i} aria-current={count===i?'page':undefined}>{label}</a>)}</div></div><ReservationView a={a} paid={paid} preview/></main>;
}

import { redirect } from 'next/navigation';
export default async function Orders({searchParams}:{searchParams:Promise<{queue?:string}>}){
 const {queue}=await searchParams;
 redirect('/admin#'+(queue&&/^\d+$/.test(queue)?'queue-'+queue:'customer-orders'));
}

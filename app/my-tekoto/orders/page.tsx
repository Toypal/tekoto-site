import { headers } from 'next/headers';
import { customerEmail } from '../../../lib/customer-auth';
import { db } from '../../../lib/checkout';
import '../portal.css';
export const dynamic='force-dynamic';
export default async function Orders(){const email=await customerEmail(new Request('https://tekoto.com',{headers:await headers()}));if(!email)return <p><a href="/my-tekoto">Sign in to My Tekoto</a></p>;const rows=await db().prepare('SELECT q.queue_number FROM live_queue_entries q JOIN checkout_attempts a ON a.id=q.attempt_id WHERE lower(a.customer_email)=? ORDER BY q.queue_number DESC').bind(email).all<{queue_number:number}>();return <main className="portal-page"><article className="portal-record"><a href="/my-tekoto">← My Tekoto</a><h1>Your reservations and payments</h1>{rows.results.map(r=><p key={r.queue_number}><a href={`/my-tekoto/order?queue=${r.queue_number}`}>Reservation #{r.queue_number} · details, terms and payments</a> · <a href={`/api/customer/terms?queue=${r.queue_number}`}>Recorded queue terms</a></p>)}</article></main>;}

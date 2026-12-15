import {accessLink} from '../../../lib/customer-access';
import '../portal.css';
export const dynamic='force-dynamic';
export const metadata={title:'Open your Tekoto account',referrer:'same-origin' as const,robots:{index:false,follow:false}};
export default async function Access({searchParams}:{searchParams:Promise<{t?:string}>}){
 const raw=(await searchParams).t||'',link=await accessLink(raw),valid=link&&!link.used_at&&Date.parse(link.expires_at)>Date.now();
 return <main className="portal-page"><header className="portal-header"><a className="portal-brand" href="/">Tekoto</a></header><section className="portal-login"><p className="portal-eyebrow">YOUR PRIVATE ACCOUNT</p><h1>{valid?'Your Tekoto account is ready.':'Sign in to your Tekoto account.'}</h1>{valid?<><p>Open your included system, payment schedule and delivery progress. No password is needed.</p><form method="post" action="/api/customer/access"><input type="hidden" name="token" value={raw}/><button type="submit">Open my Tekoto account</button></form></>:<><p>This sign-in link has expired, has already been used or is no longer available. Use your payment email to request a new sign-in code.</p><a className="order-cta" href="/my-tekoto">Request a sign-in code</a></>}<p className="portal-help">Keep your sign-in link private. Need help? info@tekoto.com</p></section></main>;
}

import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {adminEmail,getAdminUser,adminChallengeActive,safeAdminReturn} from '../../../lib/admin-auth';
import './login.css';
import LoginForm from './login-form';
export const dynamic='force-dynamic';
export const metadata={title:'Admin sign-in · Tekoto',robots:{index:false,follow:false}};
export default async function AdminLogin({searchParams}:{searchParams:Promise<{return_to?:string;sent?:string;error?:string}>}){
 const q=await searchParams,target=safeAdminReturn(q.return_to);if(await getAdminUser())redirect(target);const pending=await adminChallengeActive(await headers());
 return <main className="admin-login"><a className="admin-login-brand" href="/">Tekoto</a><section><p className="admin-login-label">PRIVATE ADMINISTRATION</p><h1>Sign in to Tekoto</h1><p>Administrator: <strong>{adminEmail}</strong></p><p>We’ll email you a one-time code. No ChatGPT account or password is needed.</p>{q.error&&<p role="alert" className="admin-login-error">{q.error==='mail'?'We couldn’t send a code. Please try again shortly.':q.error==='limit'?'Please wait before requesting another code.':'That code is incorrect, expired or already used. Try again or request a new code.'}</p>}{pending&&<><p role="status">Enter the 8-digit code sent to {adminEmail}. It expires after 10 minutes.</p><LoginForm action="/api/admin/login/verify"><input type="hidden" name="return_to" value={target}/><label htmlFor="admin-code">Email sign-in code</label><input id="admin-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" minLength={8} maxLength={8} required autoFocus/><button>Open admin panel</button></LoginForm></>}<LoginForm action="/api/admin/login/start"><input type="hidden" name="return_to" value={target}/><button className={pending?'admin-login-resend':''}>{pending?'Send a new code':'Email my sign-in code'}</button></LoginForm><p className="admin-login-small">Only the Tekoto administrator mailbox can receive this code. Sessions expire after 30 minutes of inactivity, or 8 hours maximum.</p></section></main>;
}

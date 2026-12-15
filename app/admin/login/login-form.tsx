'use client';
import {useState,type ReactNode,type FormEvent} from 'react';
export default function LoginForm({action,children}:{action:string;children:ReactNode}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();if(busy)return;const form=event.currentTarget;setBusy(true);setError('');try{const response=await fetch(action,{method:'POST',body:new FormData(form),credentials:'same-origin',headers:{Accept:'application/json'}}),data=await response.json() as {redirect?:string;error?:string};if(!response.ok||!data.redirect)throw Error(data.error||'Sign-in is unavailable. Please try again.');const target=new URL(data.redirect,location.origin);if(target.origin!==location.origin||!target.pathname.startsWith('/admin'))throw Error('Invalid sign-in destination.');location.assign(target.href)}catch(e){setError(e instanceof Error?e.message:'Sign-in is unavailable. Please try again.');setBusy(false)}}
 return <form method="post" action={action} onSubmit={submit}><fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>{children}</fieldset>{busy&&<p role="status">Please wait…</p>}{error&&<p role="alert" className="admin-login-error">{error}</p>}</form>;
}

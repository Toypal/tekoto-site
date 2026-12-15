'use client';
import {useState,type FormEvent} from 'react';
export default function MetaImport(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy)return;const data=new FormData(e.currentTarget);setBusy(true);setMessage('Importing Meta leads…');try{const response=await fetch('/api/admin/meta-leads',{method:'POST',credentials:'same-origin',body:data}),result=await response.json() as {message?:string;added?:number;alreadyPresent?:number};if(!response.ok)throw Error(result.message||'Import failed.');window.location.assign(`/admin/catalogue?added=${result.added||0}&existing=${result.alreadyPresent||0}`)}catch(e){setMessage(e instanceof Error?e.message:'Import failed. Please try again.');setBusy(false)}}
 return <details className="admin-meta-import"><summary>Import Meta leads</summary><p>Upload a Meta Instant Form CSV or TSV export. Lead IDs prevent duplicates. Importing saves enquiries without sending emails or changing opt-ins.</p><form onSubmit={submit}><label htmlFor="meta-lead-export">Meta CSV or TSV file</label><input id="meta-lead-export" type="file" name="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" required/><button type="submit" disabled={busy}>{busy?'Importing…':'Import to customer list'}</button><p role="status">{message}</p></form></details>;
}

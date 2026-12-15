// Gmail/googlemail dots and plus aliases share one mailbox. Other providers are
// left intact: a shared phone or a similar name is not enough to merge people.
export function contactKey(value:string){
 const email=String(value||'').trim().toLowerCase(),at=email.lastIndexOf('@');if(at<1)return email;
 const local=email.slice(0,at),domain=email.slice(at+1);
 return ['gmail.com','googlemail.com'].includes(domain)?local.split('+')[0].replace(/\./g,'')+'@gmail.com':email;
}

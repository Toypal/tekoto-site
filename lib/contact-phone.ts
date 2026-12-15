// Telephone appointments accept mobiles and landlines. UK local numbers default
// to +44; other countries must include their international dialling code.
export function contactPhone(value:unknown){
 let phone=typeof value==='string'?value.trim().replace(/[\s().-]/g,''):'';
 if(phone.startsWith('00'))phone='+'+phone.slice(2);
 if(/^0\d{9,10}$/.test(phone))phone='+44'+phone.slice(1);
 if(!/^\+[1-9]\d{7,14}$/.test(phone)||/(\d)\1{6,}/.test(phone.slice(1)))return '';
 return phone;
}

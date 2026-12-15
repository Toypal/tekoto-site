// Use the name supplied on the lead form, never an email address or a guess.
export function suppliedFirstName(value:unknown){
 if(typeof value!=='string')return '';
 const words=value.trim().replace(/\s+/g,' ').split(' ');if(/^(mr|mrs|ms|miss|dr|prof)\.?$/i.test(words[0]))words.shift();
 const name=words[0]||'';
 return name.length<=60&&/^[\p{L}\p{M}][\p{L}\p{M}'’.-]*$/u.test(name)&&!/^(unknown|none|null|test|n\/?a|customer)$/i.test(name)?name:'';
}
export function missingFirstName(value:unknown){return typeof value!=='string'||!value.trim();}

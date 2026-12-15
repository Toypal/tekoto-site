/* Country selection and phone formatting; no number leaves the browser here. */
'use strict';
(function(){
 const P=window.libphonenumber;
 const names=new Intl.DisplayNames(['en-GB'],{type:'region'});
 const flag=country=>[...country].map(c=>String.fromCodePoint(0x1F1E6+c.charCodeAt(0)-65)).join('');
 const countries=P.getCountries().sort((a,b)=>a==='GB'?-1:b==='GB'?1:names.of(a).localeCompare(names.of(b)));
 function mount(inputId,selectId,prefixId){
 const input=document.getElementById(inputId),select=document.getElementById(selectId);
 select.replaceChildren();
 for(const country of countries){const option=document.createElement('option');option.value=country;option.textContent=flag(country)+' +'+P.getCountryCallingCode(country)+' · '+names.of(country);select.append(option)}
 select.value='GB';
 function showCountry(){document.getElementById(prefixId).textContent=flag(select.value)+' +'+P.getCountryCallingCode(select.value)}
 showCountry();
 function parse(value){return P.parsePhoneNumberFromString(String(value||'').trim().replace(/^00/,'+'),select.value)}
 function clear(){input.setCustomValidity('')}
 function fill(value){
  const number=parse(value);if(number?.isPossible()){if(number.country&&countries.includes(number.country))select.value=number.country;else if(P.getCountryCallingCode(select.value)!==number.countryCallingCode){const matching=countries.filter(c=>P.getCountryCallingCode(c)===number.countryCallingCode);select.value=['GB','US','RU'].find(c=>matching.includes(c))||matching[0]||select.value}input.value=number.formatNational();showCountry()}else input.value=value||'';
 }
 function read(){const number=parse(input.value);if(!number?.isPossible())throw Error('Enter a valid phone number for the selected country.');return number.number}
 input.addEventListener('input',clear);select.addEventListener('change',()=>{clear();showCountry();input.focus()});
 input.addEventListener('blur',()=>{const number=parse(input.value);if(number?.isPossible()&&/^(?:\+|00)/.test(input.value.trim()))fill(input.value)});
 return {read,fill};
 }
 const reservation=mount('reservation-phone','reservation-phone-country','reservation-phone-prefix');
 window.TekotoPhone={...reservation,call:mount('call-phone','call-phone-country','call-phone-prefix')};
})();

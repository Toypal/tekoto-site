/* Public product answers and paused owner notifications. No private sources or AI calls. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./website-reservation-core.cjs'));
  else root.TekotoSupport = factory(root.TekotoReservation);
})(typeof window === 'undefined' ? {} : window, function (R) {
  'use strict';
  const batch = R.offer('batch'), stock = R.offer('stock');
  const faqs = [
    {id:'custom', question:'Do you do custom builds?', words:['custom','bespoke','custom builds'], answer:"No. Tekoto is a ready-made removable kit with a living & sleeping module and a kitchen & shower module. The only optional extra is a bunk bed (£620)."},
    {id:'system', question:'What is included in Tekoto?', words:['what is tekoto','included','modules','kitchen','shower','bed','sofa','storage'], answer:'Tekoto is a fixed two-module camper interior: living and sleeping in one module, and kitchen and shower in the other. The van and installation are not included. Optional extra: bunk bed, £620 (not included in the £7,995 price).'},
    {id:'fit', question:'Will it fit my van?', words:['fit my van','will it fit','compatible','compatibility','registration','which vans','van size','wheelbase'], answer:'Use the van checker to match your make, model, year and exact version to the Tekoto fit reference. Registration records can identify the vehicle, but you may still need to choose its size and version. Some vans need clear measurements; we do not assume that every version of a model fits.'},
    {id:'price', question:'How much does it cost?', words:['price','cost','vat','discount','saving','how much'], answer:'The 90-day delivery option is '+R.money(batch.total)+' including VAT. '+(batch.total===799500?'Save £2,000 with the Black Friday offer: pay £99 by 31 January 2027 to hold the £7,995 price for seven days. Complete your first product instalment within that week. Standard price £9,995. ':'')+'The '+stock.label.toLowerCase()+' option is currently unavailable. UK-wide delivery starts from £250 and varies by postcode.'},
    {id:'payments', question:'How do the £99 reservation and payments work?', words:['payment','payments','instalment','installment','reserve','reservation','deposit','1999','1,999','four'], answer:'The £7,995 system is paid in four equal payments: £1,999 today, £1,999 on day 30, £1,999 on day 60 and £1,998 on day 80, before delivery. Not ready yet? Reserve your slot for £99 today and pay the remaining £1,900 of your first payment within 7 days; the £99 is fully refundable until then. Delivery is 90 days from your first payment or reservation. Extras are added to your payments. Later payments are not automatic charges.'},
    {id:'delivery', question:'When will it arrive, and what does delivery cost?', words:['delivery','shipping','postcode','scotland','uk wide','arrive','90 days','15 days'], answer:'The available option has estimated delivery approximately 90 days from confirmed £99 payment, provided later payments arrive on time. The estimated month is shown with the option and saved when payment is confirmed. UK-wide delivery starts from £250 and varies by postcode. The 15-day option is currently unavailable.'},
    {id:'missed', question:'What if I miss a payment?', words:['miss','missed','late','overdue','deadline','lose my'], answer:'Missing a payment deadline can mean losing your original estimated delivery window. A late payment does not silently restore it. Any revised window needs confirmation; money is not forfeited automatically.'},
    {id:'refund', question:'Is the £99 reservation refundable?', words:['refund','refundable','cancel','cancellation'], answer:'Your £99 reservation is fully refundable before you accept a product order. Contact info@tekoto.com with your payment email and reservation reference. A refund ends the reservation; your statutory rights remain unaffected.'},
    {id:'brochure', question:'How do I get the brochure?', words:['brochure','pdf','pictures','photos','specifications'], answer:'Use “Request the brochure” on the product page and enter your name, email and phone number. The brochure is provided through the email flow after email confirmation, rather than as an unrestricted download.'}
  ];
  function answer(query) {
    const text=String(query||'').toLowerCase().replace(/[^a-z0-9% ]/g,' ').replace(/\s+/g,' ').trim();
    if(!text || /\b(warranty|insurance|crash|certification|certified|homologation|apr|finance|legal|tax)\b/.test(text))return null;
    const ranked=faqs.map(f=>({faq:f,score:f.words.reduce((n,w)=>n+(text.includes(w)?w.length:0),0)})).sort((a,b)=>b.score-a.score);
    return ranked[0]?.score>=4?ranked[0].faq:null;
  }
  function request(input, at=Date.now()) {
    if(!input||!['call','message'].includes(input.kind))throw Error('Choose a request type.');
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input.id||''))throw Error('A request reference is required.');
    const name=String(input.name||'').trim(),email=String(input.email||'').trim().toLowerCase();
    if(!name||name.length>100||/[\r\n\x00-\x1f]/.test(name)||email.length>254||!/^\S+@\S+\.\S+$/.test(email))throw Error('Check your name and email address.');
    const phone=String(input.phone||'').trim(),message=String(input.message||'').trim(),time=String(input.time||'').trim();
    if(input.kind==='call'&&!/^\+[1-9]\d{7,14}$/.test(phone))throw Error('Enter a valid phone number.');
    if(input.kind==='message'&&(message.length<5||message.length>2000))throw Error('Enter a question between 5 and 2,000 characters.');
    if(time.length>120)throw Error('Keep your preferred time under 120 characters.');
    const reference='TK-'+input.id.slice(0,8).toUpperCase(),createdAt=new Date(at).toISOString();
    const record={id:input.id,reference,kind:input.kind,name,email,phone,time,message,van:String(input.van||'').slice(0,300),createdAt,status:input.kind==='call'?'Call requested':'Question received',source:'Website support',notificationStatus:'Prepared — not sent'};
    record.ownerEmail={key:'support:'+record.id,from:'Tekoto <info@tekoto.com>',to:'info@tekoto.com',replyTo:email,subject:'Tekoto '+(record.kind==='call'?'call request':'support question')+' — '+name,body:['Reference: '+reference,'Name: '+name,'Email: '+email,phone?'Phone: '+phone:'',time?'Preferred time: '+time:'',record.van?'Van: '+record.van:'',message?'Question: '+message:'','Received: '+createdAt].filter(Boolean).join('\n'),status:'Prepared — not sent'};
    return record;
  }
  return {faqs,answer,request};
});

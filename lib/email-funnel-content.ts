import {BOOKING_URL} from './funnel-core';
export const LOGO_URL='https://tekoto.com/images/brand/Tekoto-combined-transparent.png';
export type FunnelEmail={id:string;name:string;owner:'Klaviyo'|'Cal.com'|'Tekoto backend'|'Manual review';timing:string;subject:string;preview:string;heading:string;paragraphs:string[];cta?:{label:string;url:string};guard:string;schedule?:'example'|'saved'};
export const funnelEmails:FunnelEmail[]=[
  {
    "id": "01-brochure",
    "name": "Your brochure",
    "owner": "Tekoto backend",
    "timing": "Immediately after email confirmation",
    "subject": "Your Tekoto brochure: see what’s included",
    "preview": "Explore the layout, the included features and the extras you can choose.",
    "heading": "Your Tekoto brochure is ready",
    "paragraphs": [
      "Here’s your Tekoto brochure. See how the two removable modules create living, sleeping, kitchen and washing space inside a van.",
      "Inside, you’ll find photos of the system and its layout, the standard features included in your package, and optional extras with pictures and prices.",
      "As you browse, think about how you would use the space. If something needs explaining, reply to this email and we’ll help you work through it."
    ],
    "cta": {
      "label": "Open your Tekoto brochure",
      "url": "{{ event.brochure_url }}"
    },
    "guard": "Confirmed website permission; use the existing signed, recipient-specific brochure link. Existing backend delivery remains the sole sender; do not also send from Klaviyo."
  },
  {
    "id": "02-fit",
    "name": "Van fit",
    "owner": "Klaviyo",
    "timing": "Day 1",
    "subject": "Start with your van: check the fit",
    "preview": "Enter your registration number and see which checks your setup needs.",
    "heading": "Check if it fits your van",
    "paragraphs": [
      "Start with the van you want to use. Enter its registration number on our website to check whether the Tekoto two-module system could fit."
    ],
    "cta": {
      "label": "Check if it fits your van",
      "url": "https://tekoto.com/#van"
    },
    "guard": "Eligible confirmed marketing permission; no paid reservation, pending call, reply hold or unsubscribe. Skip when fit is already recorded as checked."
  },
  {
    "id": "03-call",
    "name": "Book a call",
    "owner": "Klaviyo",
    "timing": "Day 3",
    "subject": "Make the most of your free 15-minute Tekoto call",
    "preview": "Bring your van details and your questions. We’ll help you understand your next step.",
    "heading": "Talk through your Tekoto setup",
    "paragraphs": [
      "Get clear on how Tekoto could work for you with a free 15-minute phone call.",
      "Bring your van details and your questions about fit, features, extras or payments. We’ll help you understand your next step.",
      "Choose a time that suits you. We’ll call the phone number you provide when booking."
    ],
    "cta": {
      "label": "Choose your free 15-minute appointment",
      "url": "https://cal.com/tekoto-van-camper-consultation/15min?cal.tz=Europe/London"
    },
    "guard": "Same nurture filters; stop booking invitations as soon as an appointment is booked. Booking a call is optional."
  },
  {
    "id": "04-included",
    "name": "Included features",
    "owner": "Klaviyo",
    "timing": "Day 5",
    "subject": "What your Tekoto system includes",
    "preview": "Living, sleeping, kitchen and washing space, with the standard equipment explained.",
    "heading": "Know what comes with your system",
    "paragraphs": [
      "Picture how you would use the space, from sitting down for a meal to folding out the bed at night.",
      "The living and sleeping module includes an upholstered two-seat sofa, folding dining table, fold-out double bed with foam mattress, and storage cabinets and shelves.",
      "The kitchen and washing module includes a 40 L portable fridge, stainless-steel sink with electric tap, fresh- and grey-water tanks, fold-away indoor shower with its separate water supply, and portable toilet.",
      "The standard package also includes steel frames, polycarbonate doors and divider, vinyl flooring and LED lighting.",
      "External loading rails, tools, standard securing hardware, electrical connections, a dry-powder extinguisher and a carbon-monoxide alarm are included too.",
      "Review the complete package and compare the optional extras before choosing your setup. The van and installation are not included."
    ],
    "cta": {
      "label": "Check all features",
      "url": "https://tekoto.com/"
    },
    "guard": "Same nurture filters. Product photos must show actual approved equipment; never include a stove or gas equipment."
  },
  {
    "id": "05-price",
    "name": "Price and payment plan",
    "owner": "Klaviyo",
    "timing": "Day 8",
    "subject": "Save £2,000 with Tekoto’s Black Friday offer",
    "preview": "Reserve for £99 by 31 December, then start your instalments within seven days.",
    "heading": "£2,000 off: your Tekoto for £7,995",
    "paragraphs": [
      "Save £2,000 with our Black Friday offer: £7,995 including VAT when you pay your £99 reservation no later than 31 December 2026. The standard system price is £9,995 including VAT.",
      "Reserve your place for just £99. This holds your discounted price for seven days, with your first product instalment due within that week.",
      "Pay the rest in instalments as your modules move through manufacturing and shipment, rather than all at once. Your £99 counts towards the price.",
      "Delivery is quoted separately by postcode; the van and installation are not included. Start with your van’s fit."
    ],
    "cta": {
      "label": "Check if it fits your van",
      "url": "https://tekoto.com/#van"
    },
    "guard": "Dated Black Friday offer: eligible unreserved contacts only, no reply/call hold or unsubscribe. Never send after 31 December 2026. A verified £99 reservation by the deadline holds the saving until the first product instalment deadline, seven calendar days later. Existing agreed prices remain unchanged."
  },
  {
    "id": "06-question",
    "name": "What would help?",
    "owner": "Klaviyo",
    "timing": "Day 12",
    "subject": "What do you still need to know about Tekoto?",
    "preview": "Send us the question that matters most to your decision.",
    "heading": "Let’s answer your main question",
    "paragraphs": [
      "You may have the brochure and still need one practical answer before deciding.",
      "Reply with the question that matters most to you: fit, included features, extras, price or timing. Include your van details if they would help us answer.",
      "We’ll help you understand the next step for your situation."
    ],
    "cta": {
      "label": "Reply with your question",
      "url": "mailto:info@tekoto.com?subject=My%20Tekoto%20question"
    },
    "guard": "Same nurture filters. Website questions pause automated follow-ups. Email replies require the owner to add a sales-email hold in the admin panel; mailbox reply monitoring is not connected. No invented recap or automatic claim that a call was held."
  },
  {
    "id": "call-confirmation",
    "name": "Appointment confirmation",
    "owner": "Cal.com",
    "timing": "Immediately after booking",
    "subject": "Your Tekoto call is booked",
    "preview": "Your free 15-minute phone appointment is confirmed. We’ll call the number on your booking.",
    "heading": "Your 15-minute Tekoto call is booked",
    "paragraphs": [
      "Your free Tekoto phone call is booked for {{ event.appointment_time_uk }}. Please allow 15 minutes.",
      "We’ll call the phone number you provided when booking. Have your van details and your main questions ready.",
      "If you need to change the number, reschedule or cancel, use the button below."
    ],
    "cta": {
      "label": "Manage your appointment",
      "url": "{{ event.manage_booking_url }}"
    },
    "guard": "Service message for a real booking. Cal.com calendar confirmation is the sole sender. Cal.com’s existing calendar confirmation remains in place; this replacement copy is for review. Additional reminder workflows remain unattached until approval."
  },
  {
    "id": "call-24h",
    "name": "24-hour reminder",
    "owner": "Cal.com",
    "timing": "24 hours before appointment",
    "subject": "Tomorrow: your 15-minute Tekoto call",
    "preview": "We’ll call the phone number on your booking at the confirmed time.",
    "heading": "Your Tekoto call is tomorrow",
    "paragraphs": [
      "Your free 15-minute Tekoto phone call is tomorrow, {{ event.appointment_time_uk }}.",
      "We’ll call the phone number you provided when booking. Have your van details and the question you most want answered ready.",
      "Need a different time or want to update your number? You can manage your appointment below."
    ],
    "cta": {
      "label": "Manage your appointment",
      "url": "{{ event.manage_booking_url }}"
    },
    "guard": "Confirmed future appointment only. Skip if booked less than 24 hours ahead; cancel old scheduled reminder after rescheduling or cancellation. Cal.com only; do not duplicate in Klaviyo."
  },
  {
    "id": "call-1h",
    "name": "1-hour reminder",
    "owner": "Cal.com",
    "timing": "1 hour before appointment",
    "subject": "In one hour: your Tekoto call",
    "preview": "We’ll call you in one hour. Have your van details and questions ready.",
    "heading": "Your Tekoto call starts in one hour",
    "paragraphs": [
      "We’ll call you in one hour, at {{ event.appointment_time_uk }}, for your free 15-minute Tekoto appointment.",
      "We’ll use the phone number you provided when booking. Have your van details and your main question ready.",
      "If you can’t make it or need to update the number, manage your appointment below."
    ],
    "cta": {
      "label": "Manage your appointment",
      "url": "{{ event.manage_booking_url }}"
    },
    "guard": "Confirmed future appointment only. Skip stale reminders if booked inside 1 hour; rescheduling/cancellation replaces old reminders. Cal.com only."
  },
  {
    "id": "call-no-show",
    "name": "Missed appointment",
    "owner": "Manual review",
    "timing": "After the owner records a missed call",
    "subject": "Choose another time for your Tekoto call",
    "preview": "You can book another free 15-minute appointment when it suits you.",
    "heading": "Let’s find a time that works for you",
    "paragraphs": [
      "We missed you at your Tekoto appointment.",
      "If you’d still like help with your van or the system, choose another free 15-minute call. Bring the question you want us to work through.",
      "You can see the available times below."
    ],
    "cta": {
      "label": "Choose another appointment",
      "url": "https://cal.com/tekoto-van-camper-consultation/15min?cal.tz=Europe/London"
    },
    "guard": "Owner-confirmed no-show, once per booking. Never infer a no-show or held call merely from the meeting end time."
  },
  {
    "id": "call-recap",
    "name": "Call follow-up",
    "owner": "Manual review",
    "timing": "After a held call and reviewed notes",
    "subject": "Your Tekoto call: what happens next",
    "preview": "The points we discussed and the next action we agreed.",
    "heading": "Your agreed next step",
    "paragraphs": [
      "Thank you for talking through your plans with us.",
      "[Insert the customer’s main question and the factual answer from the reviewed call notes.]",
      "[List any checks or information still needed. Include who will provide them.]",
      "[State the single next action agreed on the call, who owns it and the agreed date. Include the relevant link only if it was agreed.]"
    ],
    "guard": "Draft only until genuine notes and agreed next action are inserted and reviewed. No automatic recap."
  },
  {
    "id": "reservation-help",
    "name": "After £99 reservation",
    "owner": "Tekoto backend",
    "timing": "After verified £99 payment",
    "subject": "Your Tekoto reservation: review your next step",
    "preview": "Your first instalment, full payment schedule and next step are inside.",
    "heading": "Your £99 reservation is confirmed",
    "paragraphs": [
      "We’ve confirmed your £99 reservation payment. Your receipt and secure account-access details arrive in separate emails.",
      "Your £99 counts towards your system price. You’ll pay the rest in instalments while your modules move through manufacturing and shipment. Your next payment is highlighted below.",
      "You can add more extras when you start your instalments and make your first product payment. Review the updated amounts before paying."
    ],
    "cta": {
      "label": "Open your Tekoto account",
      "url": "https://tekoto.com/my-tekoto"
    },
    "guard": "Verified live payment only. Existing receipt/access messages remain authoritative and separate. Never send another reservation-selling email after payment.",
    "schedule": "saved"
  },
  {
    "id": "checkout-1h",
    "name": "Unfinished reservation",
    "owner": "Klaviyo",
    "timing": "1 hour after an identified unfinished reservation checkout",
    "subject": "Get help with your Tekoto reservation",
    "preview": "Start with £99, then pay in instalments while your modules are made and shipped.",
    "heading": "Let’s help you complete your reservation",
    "paragraphs": [
      "Reserve your Tekoto for £99, then pay the remaining price in instalments while your modules move through manufacturing and shipment.",
      "For the £7,995 Black Friday system, your £99 comes off the first 20%. The base instalments are shown below. Extras selected with your first product payment are added to the remaining instalments; you review the exact amounts before paying.",
      "Pay your £99 reservation by 31 December 2026 to hold the £2,000 saving for seven days. Your first product instalment is due within that week."
    ],
    "cta": {
      "label": "Ask Tekoto for help",
      "url": "mailto:info@tekoto.com?subject=Help%20with%20my%20reservation"
    },
    "guard": "Eligible marketing permission, identified checkout, provider confirmed unpaid and not processing, one reminder only. No paid/test checkouts. Black Friday version only through 31 December 2026. Show saved quote amounts if available; otherwise label the base schedule as an example excluding extras.",
    "schedule": "example"
  },
  {
    "id": "checkout-24h",
    "name": "Reservation help follow-up",
    "owner": "Klaviyo",
    "timing": "24 hours after the same confirmed-unpaid checkout",
    "subject": "Talk through your question before reserving Tekoto",
    "preview": "Use a free 15-minute call to get clear on fit, the package or payments.",
    "heading": "Get clear before you reserve",
    "paragraphs": [
      "If a question about your van, the package or payments is holding up your reservation, talk it through with us.",
      "Choose a free 15-minute phone appointment and bring the point you want answered. We’ll help you understand your next step.",
      "Pick a time that suits you. We’ll call the phone number you provide when booking."
    ],
    "cta": {
      "label": "Choose your free 15-minute appointment",
      "url": "https://cal.com/tekoto-van-camper-consultation/15min?cal.tz=Europe/London"
    },
    "guard": "Same provider and permission checks as checkout 1-hour; stop on reply, booking or verified payment. Do not stack with nurture on the same day."
  },
  {
    "id": "promotion-29dec",
    "name": "Promotion reminder",
    "owner": "Klaviyo",
    "timing": "29 December 2026, daytime London time",
    "subject": "£2,000 off Tekoto: Black Friday ends 31 December",
    "preview": "Reserve for £99 by the deadline to hold your saving for seven days.",
    "heading": "Black Friday: save £2,000",
    "paragraphs": [
      "Your Tekoto two-module system is £7,995 including VAT with our £2,000 Black Friday saving. Pay your £99 reservation no later than 31 December 2026 to secure the offer. The standard system price is £9,995 including VAT.",
      "Your £99 reserves your place and holds the discounted price for seven days. Complete your first product instalment within that week to keep the saving.",
      "Pay the rest in instalments through manufacturing and shipment. Your £99 counts towards the total.",
      "Delivery is quoted separately by postcode; the van and installation are not included."
    ],
    "cta": {
      "label": "Check if it fits your van",
      "url": "https://tekoto.com/#van"
    },
    "guard": "29 December 2026 only. Eligible unreserved contacts with recorded marketing permission, no reply/call hold or unsubscribe. Skip already-reserved customers, who use their saved seven-day payment deadline. Replaces regular nurture that day; never change existing agreed prices."
  },
  {
    "id": "promotion-31dec",
    "name": "Promotion final day",
    "owner": "Klaviyo",
    "timing": "31 December 2026, daytime London time",
    "subject": "£2,000 Black Friday saving: reserve your Tekoto today",
    "preview": "Pay £99 by the end of today to hold the discounted price for seven days.",
    "heading": "Last day to reserve your £2,000 Black Friday saving",
    "paragraphs": [
      "Your Tekoto two-module system is £7,995 including VAT with our £2,000 Black Friday saving. Today, 31 December 2026, is the final day to reserve this offer. The standard system price is £9,995 including VAT.",
      "Pay your £99 reservation by the end of today, UK time, to hold the discounted price for seven days. Your first product instalment is due within that week.",
      "Your £99 counts towards the price. Pay the rest in instalments while your modules are manufactured and shipped.",
      "Delivery is quoted separately by postcode; the van and installation are not included."
    ],
    "cta": {
      "label": "Check if it fits your van",
      "url": "https://tekoto.com/#van"
    },
    "guard": "31 December 2026 only, before 2027-01-01T00:00:00Z. Eligible unreserved contacts, no reply/call hold or unsubscribe. Skip already-reserved customers: a qualifying reservation made today holds the saving until 7 January 2027, 23:59 UK time. Never send after the campaign cutoff or alter existing agreements."
  }
];
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!)).replace(/[^\x00-\x7f]/gu,c=>'&#'+c.codePointAt(0)+';');
function paymentScheduleHtml(e:FunnelEmail,review:boolean){
 if(!e.schedule)return '';
 const row=(label:string,amount:string,due:string,first=false)=>`<tr${first?' style="background:#edf6cf;font-weight:bold"':''}><td style="padding:12px 8px;border-bottom:1px solid #d4e0dc">${label}${first?' &#183; FIRST PAYMENT':''}</td><td style="padding:12px 8px;border-bottom:1px solid #d4e0dc">${amount}</td><td style="padding:12px 8px;border-bottom:1px solid #d4e0dc">${due}</td></tr>`;
 const table=(rows:string)=>'<table role="table" width="100%" style="border-collapse:collapse;font-size:14px;line-height:1.5;margin:20px 0"><tr><th scope="col" align="left">Payment</th><th scope="col" align="left">Amount</th><th scope="col" align="left">No later than</th></tr>'+rows+'</table>';
 const sample=table(row('First 20%, less your &#163;99','&#163;1,500','7 days after reservation',true)+row('25%','&#163;1,998.75','35 days after reservation')+row('35%','&#163;2,798.25','60 days after reservation')+row('Final 20%','&#163;1,599','80 days after reservation'));
 const actual=table('{% for payment in event.payment_schedule %}'+row('{{ payment.label }}','{{ payment.amount }}','{{ payment.due_label }}') .replace('<tr>','<tr{% if payment.first %} style="background:#edf6cf;font-weight:bold"{% endif %}>').replace('{{ payment.label }}','{{ payment.label }}{% if payment.first %} &#183; FIRST PAYMENT{% endif %}')+'{% endfor %}');
 if(review)return '<p><strong>Review illustration: base system without extras.</strong> Customer emails use their saved amounts and calendar dates when available.</p>'+sample;
 return '{% if event.payment_schedule %}'+actual+'{% else %}'+(e.schedule==='example'?'<p>Base system example, excluding extras. Dates run from your confirmed &#163;99 reservation payment.</p>'+sample:'<p>Your account shows each instalment amount and its exact &ldquo;No later than&rdquo; date. Your first product payment is due within seven days of your reservation.</p>')+'{% endif %}';
}
export function emailHtml(e:FunnelEmail,review=false){
 const text=(s:string)=>escape(s).replace(/\{\{([^}]+)\}\}/g,'{{$1}}');
 const footer=e.owner==='Cal.com'?'This message is about your booked appointment.':'<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border:2px solid #103a3c;border-radius:6px;background:#f2f6f4"><a role="button" href="{% unsubscribe_link %}" style="display:inline-block;padding:12px 22px;color:#103a3c;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;line-height:20px;text-decoration:none">Unsubscribe</a></td></tr></table>';
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(e.subject)}</title></head><body style="margin:0;background:#f6f8f7;color:#103a3c;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden">${escape(e.preview)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:12px"><tr><td align="center" style="padding:28px 24px 8px"><a href="https://tekoto.com/"><img src="${LOGO_URL}" width="240" alt="Tekoto" style="width:240px;max-width:100%;height:auto;border:0"></a></td></tr><tr><td style="padding:20px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6">${review?'<p style="color:#925b11;font-weight:bold">DRAFT · PAUSED · '+escape(e.owner)+'</p>':''}<h1 style="font-size:28px;line-height:1.2">${escape(e.heading)}</h1><p>Hi {{ first_name|default:'there' }},</p>${e.paragraphs.map(p=>'<p>'+text(p)+'</p>').join('')}${paymentScheduleHtml(e,review)}${e.cta?'<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#dff581" style="border-radius:8px"><a href="'+e.cta.url+'" style="display:inline-block;padding:16px 22px;color:#103a3c;font-size:17px;font-weight:bold;text-decoration:none">'+escape(e.cta.label)+'</a></td></tr></table>':''}<p>The Tekoto team<br><a href="mailto:info@tekoto.com" style="color:#103a3c">info@tekoto.com</a></p></td></tr><tr><td style="padding:16px 28px 24px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;border-top:1px solid #d4e0dc">${footer}<p>Heartoid Ltd trading as Tekoto · Company 14102802<br>{{ organization.full_address }}</p></td></tr></table></td></tr></table></body></html>`;
}

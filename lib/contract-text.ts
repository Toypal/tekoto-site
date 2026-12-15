import { batchVersion,stockVersion,batchTiming,outwardPolicy,freightEstimate } from './product-agreement';
export const queueContractVersion = batchVersion;
export const queueContractText = `TEKOTO — £99 REFUNDABLE QUEUE TERMS
Version: ${queueContractVersion}

Seller: Heartoid Ltd, trading as Tekoto, company 14102802.
Correspondence: 338a Regents Park Road, Office 3 and 4, London, N3 2LN. Not a showroom or collection point.
Contact and complaints: info@tekoto.com.

WHAT YOU ARE PAYING FOR
You pay £99 GBP now for a numbered place in the production queue. This is not a product order and does not start production. No product balance is charged now. There is no subscription. Stripe or PayPal processes the payment. We issue a queue number after verified payment.

REFUNDS AND CANCELLATION
Before accepting a later product order you may cancel at any time and receive the full £99 back, without giving a reason. Email a clear cancellation request to info@tekoto.com, using your payment email and queue reference if available. You may use the cancellation form below but do not have to. Cancelling ends your queue place; rejoining does not restore the original position. We normally process refunds to the original method within 3–7 working days, subject to any shorter statutory deadline. Your provider may take additional time to show the credit. Statutory rights are not restricted.

WHAT HAPPENS NEXT
We email your confirmation immediately after verified payment. We send a written product offer with final specification, VAT-inclusive product price with free self-collection, the first payment deadline, later payment milestones and batch arrival estimate before you decide whether to order. We communicate next steps by email; no call is required.
For new queue places, the first 45% is due within 3 calendar days of the written offer, with the £99 credited against it. Previously agreed customers retain their original offer period. Later product instalments are 45% after inspection and before shipment, and 10% after shipment and UK customs clearance are confirmed, before handover. The written offer sets out the conditions for each later payment. We confirm later dates as the milestones are reached. No automatic later charges are authorised by the £99 payment. Missing a product-payment deadline may release a delivery-batch place; there is no automatic move to the next month and no automatic forfeiture of money.

PRODUCT AND DELIVERY
Tekoto supplies a removable two-module camper interior, not a van or installation. The final included items and chosen standard cabinet finish will be confirmed before a product order. The introductory system price displayed during your queue checkout and your handover preference are recorded separately. A promotional batch price, where shown, is for ordering ahead and paying in stages. It is not a discount on ready stock. ${outwardPolicy} Those later costs are not charged by this £99 payment. ${batchTiming} We will notify you of changes. Agreed dates and statutory delivery rights are unaffected.

COMPATIBILITY AND LATER ORDERS
Your van selection is an initial dimensional screen, not installation approval. Before the first product payment you receive the critical dimensions and drawing. Personally check clear loading access, operating space, obstructions and payload. No uploaded measurements are required. Our responsibility for accurate specifications, descriptions and advice is not excluded. Standard colour choices are not treated as bespoke manufacture. Product cancellation rights and the direct bulky-return cost information and return destination will be supplied before a binding product order. We do not currently offer return collection. ${freightEstimate} Read the standard customer agreement at https://tekoto.com/order-agreement.

OPTIONAL MODEL CANCELLATION FORM
To: Heartoid Ltd, trading as Tekoto, 338a Regents Park Road, Office 3 and 4, London, N3 2LN; info@tekoto.com.
I/We hereby give notice that I/We cancel my/our contract for the following service: Tekoto £99 queue place.
Ordered on:
Name of consumer(s):
Address of consumer(s):
Payment email and queue reference, if available:
Date:
Signature of consumer(s), only if notified on paper:

Support: info@tekoto.com. Privacy notice: https://tekoto.com/privacy.
Form and return information: https://tekoto.com/my-tekoto?section=returns.
These terms do not replace any earlier terms you have already agreed.`;

export const stockQueueTerms = `TEKOTO — £99 REFUNDABLE UK READY-STOCK QUEUE
Version: ${stockVersion}

Heartoid Ltd trading as Tekoto, company 14102802. 338a Regents Park Road, Office 3 and 4, London N3 2LN, UK. Contact: info@tekoto.com.

The £99 payment reserves a numbered place in the UK ready-stock queue. No system or delivery slot is allocated now. It does not start a two-week delivery clock or place a product order. We will email your payment receipt and, when stock and a handover slot are available for you, a written offer. There is no guaranteed stock date.

The ready-stock system is £9,995 including VAT. If you accept, the £99 comes off that price, leaving £9,896 payable in one payment. No balance is taken automatically. No batch discount, staged payments or automatic switch of queues applies. We will confirm the specification, van dimensions and handover arrangements before you decide. Collection is free by appointment from our Felixstowe or Southampton warehouse. Optional home delivery is quoted separately by postcode.

You may decline the offer. Before accepting a product order, request a full £99 refund at any time, without giving a reason, by emailing info@tekoto.com with your payment email or queue reference. A refund ends the queue place. We normally process refunds within 3–7 working days, subject to statutory deadlines. You can also use https://tekoto.com/cancellation. Your statutory rights are unaffected.

Read your ready-stock agreement: https://tekoto.com/order-agreement?plan=stock. Your original accepted terms are retained in your account.`;
export async function textHash(text: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map(n=>n.toString(16).padStart(2,"0")).join("");
}

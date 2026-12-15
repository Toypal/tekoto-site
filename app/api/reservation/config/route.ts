import R from '../../../../lib/reservation-core.cjs';
import { liveConfigured,json } from '../../../../lib/checkout';
import { env } from 'cloudflare:workers';
import { reservationVersion } from '../../../../lib/reservation-offer';
export function GET(){const open=env.TEKOTO_CHECKOUT_OPEN==='true';const stripe=open&&liveConfigured('stripe')&&!!env.STRIPE_LIVE_WEBHOOK_SECRET?.startsWith('whsec_');const paypal=open&&liveConfigured('paypal');return json({termsVersion:reservationVersion,amount:9900,currency:'GBP',deliveryClock:'reservation_paid',offers:{batch:R.offer('batch'),stock:R.offer('stock')},stripe,paypal,checkoutOpen:stripe||paypal});}

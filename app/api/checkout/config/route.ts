import { env } from "cloudflare:workers";
import { liveConfigured, json } from "../../../../lib/checkout";

export function GET() {
  const open = env.TEKOTO_CHECKOUT_OPEN === "true";
  const stripe = open && liveConfigured("stripe") && !!env.STRIPE_LIVE_WEBHOOK_SECRET?.startsWith("whsec_");
  const paypal = open && liveConfigured("paypal");
  return json({ sandbox: false, stripe, paypal, checkoutOpen: stripe || paypal });
}

import { env } from "cloudflare:workers";

async function sha256(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

// Purchase is emitted only after a payment provider has confirmed the £99 payment.
export async function sendMetaQueuePurchase(attemptId: string, email: string, consent: boolean, userAgent: string, test = false, campaignVariant = "A", valuePounds = 99): Promise<number> {
  if (!consent || !env.META_TEKOTO_PIXEL_ID || !env.META_TEKOTO_CAPI_TOKEN) return 0;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(env.META_TEKOTO_PIXEL_ID)}/events`, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: env.META_TEKOTO_CAPI_TOKEN,
        data: [{
          event_name: test ? "TestPurchase" : "Purchase",
          event_time: Math.floor(Date.now() / 1000),
          event_id: test ? `tekoto-test-${attemptId}` : `tekoto-queue-${attemptId}`,
          action_source: "website",
          event_source_url: "https://tekoto.com/checkout-result",
          user_data: { em: [await sha256(email.trim().toLowerCase())], client_user_agent: userAgent },
          custom_data: { currency: "GBP", value: test ? 1 : valuePounds, order_id: attemptId, campaign_variant: campaignVariant === "B" ? "B" : "A", experiment_id: "spring-message-v1", ...(test ? { test_mode: true } : {}) },
        }],
      }),
    });
    const result=await response.json() as {events_received?:number;error?:{code?:number;error_subcode?:number}};
    if (!response.ok || result.events_received !== 1) throw new Error(`Meta conversion API returned ${response.status}; code ${result.error?.code ?? 'none'}; subcode ${result.error?.error_subcode ?? 'none'}; events_received ${result.events_received ?? 0}`);
    console.info('TekoTo Meta Purchase accepted', {attemptId,eventId:test ? `tekoto-test-${attemptId}` : `tekoto-queue-${attemptId}`,eventsReceived:result.events_received});
    return result.events_received;
  } finally { clearTimeout(timeout); }
}

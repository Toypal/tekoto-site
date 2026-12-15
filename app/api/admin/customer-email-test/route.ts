import { env } from "cloudflare:workers";
import { csrfOkay, owner } from "../../../../lib/admin";
import { json } from "../../../../lib/checkout";

export async function POST(request: Request) {
  if (!(await owner())) return json({ error: "Owner sign-in required" }, 403);
  if (!csrfOkay(request)) return json({ error: "Invalid request origin" }, 403);
  if (!env.TEKOTO_MAIL_WEBHOOK_URL || !env.TEKOTO_MAIL_WEBHOOK_SECRET) return json({ error: "Mail service unavailable" }, 503);
  let sent = false;
  try {
    const response = await fetch(env.TEKOTO_MAIL_WEBHOOK_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "customer_queue_confirmation", secret: env.TEKOTO_MAIL_WEBHOOK_SECRET,
        queue: 13, reference: "TK-Q-000013-AABB0001", recipient: "info@tekoto.com", amountPaidPence: 9900 }),
      signal: AbortSignal.timeout(8000),
    });
    sent = response.ok && (await response.text()).trim() === "sent";
  } catch { /* show failed result without leaking transport details */ }
  return Response.redirect(new URL(`/admin?customer_email_test=${sent ? "sent" : "failed"}`, request.url), 303);
}

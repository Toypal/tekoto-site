import { env } from "cloudflare:workers";

type OwnerAlert = {
  event: "queue_paid" | "stage_updated";
  queue: number;
  name?: string;
  email?: string;
  phone?: string | null;
  van?: string;
  delivery?: string;
  provider?: string;
  paidAt?: string;
  stage?: string;
  dates?: Record<string, string | null>;
  estimate?: string | null;
};

export async function sendOwnerAlert(alert: OwnerAlert): Promise<boolean> {
  const url = env.TEKOTO_MAIL_WEBHOOK_URL;
  const secret = env.TEKOTO_MAIL_WEBHOOK_SECRET;
  if (!url || !secret) {
    console.error("TekoTo owner email is not configured");
    return false;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...alert, secret }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok || (await response.text()).trim() !== "sent") {
      console.error("TekoTo owner email was not accepted", response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.error("TekoTo owner email failed", error instanceof Error ? error.message : "unknown error");
    return false;
  }
}

import { csrfOkay, owner } from "../../../../lib/admin";
import { json } from "../../../../lib/checkout";
import { sendOwnerAlert } from "../../../../lib/owner-alert";

export async function POST(request: Request) {
  if (!(await owner())) return json({ error: "Owner sign-in required" }, 403);
  if (!csrfOkay(request)) return json({ error: "Invalid request origin" }, 403);
  const sent = await sendOwnerAlert({ event: "queue_paid", queue: 13, name: "Tekoto email test", provider: "internal test" });
  return Response.redirect(new URL(`/admin?email_test=${sent ? "sent" : "failed"}`, request.url), 303);
}

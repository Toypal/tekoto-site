import { pendingCustomerEmailCookie, requestIsSameOrigin, sendCustomerCode } from "../../../../../lib/customer-auth";
import { normalizeEmail } from "../../../../../lib/verification";
import { orderQueue } from "../../../../../lib/fit-confirmation";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return new Response("Invalid request", { status: 403 });
  const form = await request.formData();
  const email = normalizeEmail(form.get("email"));
  const result = await sendCustomerCode(email);
  const url = new URL("/my-tekoto", request.url);
  const queue=orderQueue(form.get('queue'));if(queue)url.searchParams.set('queue',String(queue));
  url.searchParams.set(result === "unavailable" ? "mail_error" : "sent", "1");
  return new Response(null, { status: 303, headers: {
    Location: url.toString(),
    ...(email ? { "Set-Cookie": pendingCustomerEmailCookie(email) } : {}),
  } });
}

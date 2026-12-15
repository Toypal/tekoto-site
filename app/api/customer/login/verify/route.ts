import { clearPendingCustomerEmailCookie, customerCookie, customerLoginLink, exchangeCustomerCode, pendingCustomerEmail, requestIsSameOrigin } from "../../../../../lib/customer-auth";
import { orderQueue } from "../../../../../lib/fit-confirmation";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return new Response("Invalid request", { status: 403 });
  const form = await request.formData();
  const loginId = String(form.get("loginId") || "");
  const email = loginId ? (await customerLoginLink(loginId))?.email : pendingCustomerEmail(request.headers);
  const code = String(form.get("code") || "").trim();
  const token = email ? await exchangeCustomerCode(email, code, loginId) : null;
  const queue=orderQueue(form.get('queue'));
  const url = new URL(token&&queue?"/my-tekoto/order":"/my-tekoto", request.url);
  if(queue)url.searchParams.set('queue',String(queue));
  if (!token) {
    url.searchParams.set("invalid", "1");
    if (loginId) url.searchParams.set("login", loginId);
    return Response.redirect(url, 303);
  }
  const response = new Response(null, { status: 303, headers: { Location: url.toString() } });
  response.headers.set("Set-Cookie", customerCookie(token));
  response.headers.append("Set-Cookie", clearPendingCustomerEmailCookie());
  return response;
}

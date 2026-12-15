import { clearCustomerCookie, requestIsSameOrigin, revokeCustomerSession } from "../../../../lib/customer-auth";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return new Response("Invalid request", { status: 403 });
  await revokeCustomerSession(request);
  const response = new Response(null, { status: 303, headers: { Location: new URL("/my-tekoto", request.url).toString() } });
  response.headers.set("Set-Cookie", clearCustomerCookie());
  return response;
}

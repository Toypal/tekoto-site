import storefront from '../lib/storefront.html?raw';
import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import {dispatchFunnel} from '../lib/email-funnel';

export default {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const url = new URL(request.url);
    // One address for search engines: www goes to tekoto.com (page loads only, so form posts are untouched).
    if (url.hostname === 'www.tekoto.com' && ['GET','HEAD'].includes(request.method)) {
      url.hostname = 'tekoto.com';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/' && ['GET','HEAD'].includes(request.method)) {
      return new Response(request.method === 'HEAD' ? null : storefront, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, async () => {
      const response=await handler.fetch(request, env, ctx);
      if(env.TEKOTO_FUNNEL_MODE==='live')ctx.waitUntil(dispatchFunnel().catch(()=>console.error('Tekoto paused-email integration needs review')));
      return response;
    });
  },
};

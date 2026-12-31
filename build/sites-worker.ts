import storefront from '../lib/storefront.html?raw';
import v2Page from '../public/v2/index.html?raw';
import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import {dispatchFunnel} from '../lib/email-funnel';
import {syncKlaviyoProfilesToMeta} from '../lib/meta-crm-sync';


const swap = (html:string, from:string, to:string) => { if (!html.includes(from)) throw new Error('van fit page: missing '+from.slice(0,40)); return html.replace(from, to); };
const fitTitle = 'Will Tekoto fit my van? Van fit check | Tekoto';
const fitDescription = 'Check in a minute whether the Tekoto removable camper kit fits your van. Enter your UK registration or pick your make, model and year: Sprinter, Transit, Crafter, Ducato, Relay, Boxer, Movano, Master and more.';
const vanFitPage = [
  ['<title>Tekoto | A camper van in minutes, not months</title>', '<title>'+fitTitle+'</title>'],
  ['content="Tekoto is a removable two-module camper interior for large vans: bed, kitchen, shower and living space. £7,995 including VAT, reserve for £99. Check if it fits your van."', 'content="'+fitDescription+'"'],
  ['<link rel="canonical" href="https://tekoto.com/">', '<link rel="canonical" href="https://tekoto.com/van-fit">'],
  ['<meta property="og:title" content="Tekoto | A camper van in minutes, not months">', '<meta property="og:title" content="'+fitTitle+'">'],
  ['<meta property="og:url" content="https://tekoto.com/">', '<meta property="og:url" content="https://tekoto.com/van-fit">'],
  ['<div data-page="0">', '<div data-page="0" hidden>'],
  ['<div data-page="1" hidden>', '<div data-page="1">'],
  ['<p class="lead">Enter your UK registration, or choose your van below.</p>', '<p class="lead">Enter your UK registration, or choose your van below.</p><p class="small">The check covers the Mercedes-Benz Sprinter, Ford Transit, Volkswagen Crafter, MAN TGE, Fiat Ducato, Citroën Relay, Peugeot Boxer, Vauxhall Movano, Renault Master, Iveco Daily and Nissan Interstar, by model year and body size. Compact vans such as the Vauxhall Vivaro and Peugeot Expert are too small for the kit.</p>'],
].reduce((html, [from, to]) => swap(html, from, to), storefront);

export default {
  // Replaces Zapier: new Klaviyo profiles -> Meta CRM 'Subscribed' lead stage, every 5 minutes.
  async scheduled(_event: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    ctx.waitUntil(syncKlaviyoProfilesToMeta(env as any).then(r=>console.info('Tekoto meta crm sync',r)).catch(e=>console.error('Tekoto meta crm sync failed',String(e))));
  },
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const url = new URL(request.url);
    // One address for search engines: www goes to tekoto.com (page loads only, so form posts are untouched).
    if (url.hostname === 'www.tekoto.com' && ['GET','HEAD'].includes(request.method)) {
      url.hostname = 'tekoto.com';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/van-fit/' && ['GET','HEAD'].includes(request.method)) return Response.redirect('https://'+url.host+'/van-fit', 301);
    // The van fit check has its own address so search engines can list it as a separate page.
    // The order flow now lives in the homepage order screens (four equal payments, terms v5).
    // Each step of the van check and order has its own address (for Clarity, Meta and Google page counts); the homepage serves them all.
    const flowPath = /^\/(van-fit(\/(result|check-needed))?|order(\/(payment|request-saved))?)$/.test(url.pathname);
    // Homepage: the new V2 page (public/v2), with its relative asset paths pointed at /v2/ and the noindex tag removed.
    if ((url.pathname === '/' || flowPath) && ['GET','HEAD'].includes(request.method)) {
      const html = v2Page.replace('<meta name="robots" content="noindex,nofollow">', '').replace(/(["'(|,])((?:img|vid|js)\/)/g, '$1/v2/$2').replace('data-dir="f2"', 'data-dir="/v2/f2"').replace('data-dir-hd="f3"', 'data-dir-hd="/v2/f3"').replace('src="vans.js"', 'src="/v2/vans.js"');
      return new Response(request.method === 'HEAD' ? null : html, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
    }
    // The previous homepage stays available at /order.
    if ((url.pathname === '/' || url.pathname === '/order') && ['GET','HEAD'].includes(request.method)) {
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

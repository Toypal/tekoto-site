import { normalizeEmail } from "./verification";

type Delivery = (email: string, subject: string, body: string, key: string) => Promise<boolean>;
const hour = 3600000;
const body = [
  "Here’s your Tekoto photo catalogue:", "https://tekoto.com/catalogue", "",
  "Take a closer look at the two modules, from the dining and double-bed layouts to the kitchenette and fold-away shower area.",
  "Save this link to come back to the photos, or reply if you have a question about the system.", "",
  "Tekoto", "Heartoid Ltd · info@tekoto.com", "",
  "You received this email because a Tekoto catalogue was requested for this address. No reservation has been made.",
].join("\n");
const answer = (payload: object, status = 200) => Response.json(payload, { status, headers: {"Cache-Control":"no-store"} });

export async function requestCatalogue(request: Request, database: () => D1Database, send: Delivery) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return answer({error:"Please use the form on the Tekoto website."}, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer({error:"Invalid request."}, 415);
  const raw = await request.text();
  if (raw.length > 1536) return answer({error:"Invalid request."}, 413);
  let data;
  try { data = JSON.parse(raw); } catch { return answer({error:"Invalid request."}, 400); }
  if (!data || typeof data !== "object" || Array.isArray(data)) return answer({error:"Invalid request."}, 400);
  if (data.website) return answer({ok:true});
  const email = typeof data.email === "string" && data.email.length <= 254 && normalizeEmail(data.email);
  if (!email || data.purpose !== "catalogue-v1") return answer({error:"Enter a valid email address."}, 400);
  const now = Date.now(), db = database(), id = "cat_" + crypto.randomUUID(), until = (Math.floor(now/hour)+1)*hour;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(until + ":" + (request.headers.get("cf-connecting-ip") || "unknown")));
  const bucket = Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,"0")).join("");
  await db.prepare("DELETE FROM catalogue_limits WHERE until_ms < ?").bind(now).run();
  const throttle = await db.prepare("INSERT INTO catalogue_limits(bucket,until_ms,hits) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<12")
    .bind(bucket,until).run();
  if (!throttle.meta.changes) return answer({error:"Too many requests. Please try again later."}, 429);
  // Atomically claim delivery. A retry after a mail timeout reuses the provider's idempotency key.
  const row = await db.prepare(`INSERT INTO catalogue_requests(email,requested_at,last_attempt,delivery_key,source,variant,notice)
    VALUES(?,?,?,?,?,?,'catalogue-v1') ON CONFLICT(email) DO UPDATE SET
    last_attempt=excluded.last_attempt, requested_at=excluded.requested_at, source=excluded.source, variant=excluded.variant,
    delivery_key=CASE WHEN catalogue_requests.sent_at IS NULL THEN catalogue_requests.delivery_key ELSE excluded.delivery_key END, sent_at=NULL
    WHERE catalogue_requests.last_attempt<=? AND (catalogue_requests.sent_at IS NULL OR catalogue_requests.sent_at<=?)
    RETURNING delivery_key`).bind(email,now,now,id,data.source==="exit"?"exit":data.source==="gallery"?"gallery":"footer",data.variant==="B"?"B":"A",now-60000,now-24*hour).first<{delivery_key:string}>();
  if (!row) {
    const prior=await db.prepare("SELECT sent_at FROM catalogue_requests WHERE email=?").bind(email).first<{sent_at:number|null}>();
    return prior?.sent_at ? answer({ok:true}) : answer({error:"Please wait a minute before trying again."},429);
  }
  if (!(await send(email,"Your Tekoto photo catalogue",body,row.delivery_key)))
    return answer({error:"We couldn’t send that email. Please try again in a minute."},503);
  await db.prepare("UPDATE catalogue_requests SET sent_at=? WHERE email=? AND delivery_key=?").bind(Date.now(),email,row.delivery_key).run();
  return answer({ok:true,requestAccepted:true});
}

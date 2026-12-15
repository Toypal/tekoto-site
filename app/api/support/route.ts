import {websiteSupport} from '../../../lib/website-support';
import { db } from "../../../lib/checkout";

export const runtime = "edge";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid request" }, { status: 403 });
  if(!request.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'Invalid request'},{status:415});
  const raw=await request.text();if(raw.length>8192)return Response.json({error:'Request too large'},{status:413});
  let data: Record<string, unknown>;
  try { data = JSON.parse(raw) as Record<string, unknown>; } catch { return Response.json({ error: "Invalid message" }, { status: 400 }); }
  if(!data||typeof data!=='object'||Array.isArray(data))return Response.json({error:'Invalid request'},{status:400});
  if(data.kind==='call'||data.kind==='message')return websiteSupport(request,data);
  if (data.website) return Response.json({ ok: true });
  const name = String(data.name || "").trim();
  const email = String(data.email || "").trim().toLowerCase();
  const message = String(data.message || "").trim();
  const topic = String(data.topic || "General question").trim();
  const queue = data.queueNumber ? Number(data.queueNumber) : null;
  if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || message.length < 10 || message.length > 2000 || topic.length > 80 || (queue !== null && (!Number.isInteger(queue) || queue < 1))) {
    return Response.json({ error: "Please check your name, email and message." }, { status: 400 });
  }
  const recent = await db().prepare("SELECT COUNT(*) AS count FROM support_tickets WHERE email = ? AND created_at > ?")
    .bind(email, new Date(Date.now() - 3600000).toISOString()).first<{ count: number }>();
  if ((recent?.count || 0) >= 3) return Response.json({ error: "Too many messages. Please email info@tekoto.com instead." }, { status: 429 });
  const id = crypto.randomUUID();
  await db().prepare("INSERT INTO support_tickets (id, name, email, queue_number, topic, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, name, email, queue, topic, message, new Date().toISOString()).run();
  return Response.json({ ok: true, reference: id.slice(0, 8).toUpperCase() });
}

// Replaces the Zapier zap "Meta Conversion Leads" (Klaviyo New Profile -> Facebook Conversions "Subscribed").
// Every few minutes: new Klaviyo profiles are sent to the Meta dataset as a CRM "Subscribed" lead stage,
// so Meta's Conversion Leads optimisation learns which leads joined the funnel. No Zapier, no n8n.

type Env = {
  DB: D1Database;
  TEKOTO_KLAVIYO_API_KEY?: string;
  META_TEKOTO_CAPI_TOKEN?: string;
  META_TEKOTO_PIXEL_ID?: string;
  TEKOTO_META_CRM_SYNC?: string;
};

const DATASET_FALLBACK = '1480411273955175';

async function sha256(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

async function ensureTable(db: D1Database) {
  await db.prepare("CREATE TABLE IF NOT EXISTS meta_crm_sync (id TEXT PRIMARY KEY, kind TEXT NOT NULL, created_at TEXT, sent_at TEXT, status TEXT, detail TEXT)").run();
}

async function getCursor(db: D1Database): Promise<string> {
  const row = await db.prepare("SELECT detail FROM meta_crm_sync WHERE id='cursor'").first<{ detail: string }>();
  if (row?.detail) return row.detail;
  // First run starts now, so leads Zapier already sent are not sent twice.
  const start = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  await db.prepare("INSERT OR REPLACE INTO meta_crm_sync (id, kind, detail, sent_at) VALUES ('cursor','cursor',?,?)").bind(start, start).run();
  return start;
}

export async function syncKlaviyoProfilesToMeta(env: Env): Promise<{ checked: number; sent: number; error?: string }> {
  if (!env.DB) return { checked: 0, sent: 0, error: 'no database' };
  await ensureTable(env.DB);
  const r = await runSync(env).catch(e => ({ checked: 0, sent: 0, error: String(e).slice(0, 300) }));
  const at = new Date().toISOString();
  await env.DB.prepare("INSERT OR REPLACE INTO meta_crm_sync (id, kind, sent_at, status, detail) VALUES ('lastrun','lastrun',?,?,?)").bind(at, r.error ? 'error' : 'ok', JSON.stringify(r)).run();
  return r;
}

async function runSync(env: Env): Promise<{ checked: number; sent: number; error?: string }> {
  if (env.TEKOTO_META_CRM_SYNC === 'off') return { checked: 0, sent: 0, error: 'switched off' };
  if (!env.TEKOTO_KLAVIYO_API_KEY || !env.META_TEKOTO_CAPI_TOKEN) return { checked: 0, sent: 0, error: 'missing settings' };
  const db = env.DB;
  const cursor = await getCursor(db);
  const url = new URL('https://a.klaviyo.com/api/profiles');
  url.searchParams.set('filter', `greater-than(created,${cursor})`);
  url.searchParams.set('sort', 'created');
  url.searchParams.set('page[size]', '100');
  url.searchParams.set('fields[profile]', 'email,phone_number,first_name,last_name,created');
  const kr = await fetch(url, { headers: { Authorization: 'Klaviyo-API-Key ' + env.TEKOTO_KLAVIYO_API_KEY, revision: '2026-10-15', Accept: 'application/vnd.api+json' }, signal: AbortSignal.timeout(15000) });
  if (!kr.ok) return { checked: 0, sent: 0, error: 'klaviyo ' + kr.status };
  const body = await kr.json() as { data?: Array<{ id: string; attributes: { email?: string | null; phone_number?: string | null; first_name?: string | null; last_name?: string | null; created: string } }> };
  const profiles = body.data || [];
  if (!profiles.length) return { checked: 0, sent: 0 };

  const events: unknown[] = [];
  const ids: string[] = [];
  for (const p of profiles) {
    const a = p.attributes;
    const done = await db.prepare('SELECT status FROM meta_crm_sync WHERE id=?').bind('klaviyo:' + p.id).first<{ status: string }>();
    if (done?.status === 'sent') continue;
    const user_data: Record<string, string[]> = {};
    if (a.email) user_data.em = [await sha256(a.email.trim().toLowerCase())];
    if (a.phone_number) user_data.ph = [await sha256(a.phone_number.replace(/[^0-9]/g, ''))];
    if (a.first_name) user_data.fn = [await sha256(a.first_name.trim().toLowerCase())];
    if (a.last_name) user_data.ln = [await sha256(a.last_name.trim().toLowerCase())];
    if (!user_data.em && !user_data.ph) continue;
    events.push({
      event_name: 'Subscribed',
      event_time: Math.floor(new Date(a.created).getTime() / 1000),
      event_id: 'tekoto-klaviyo-sub-' + p.id,
      action_source: 'system_generated',
      user_data,
      custom_data: { event_source: 'crm', lead_event_source: 'Klaviyo' },
    });
    ids.push(p.id);
  }

  const newest = profiles[profiles.length - 1].attributes.created.replace(/\+00:00$/, 'Z');
  if (!events.length) {
    await db.prepare("UPDATE meta_crm_sync SET detail=?, sent_at=? WHERE id='cursor'").bind(newest, new Date().toISOString()).run();
    return { checked: profiles.length, sent: 0 };
  }
  const dataset = env.META_TEKOTO_PIXEL_ID || DATASET_FALLBACK;
  const mr = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(dataset)}/events`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ access_token: env.META_TEKOTO_CAPI_TOKEN, data: events }),
  });
  const res = await mr.json() as { events_received?: number; error?: { message?: string; code?: number } };
  const now = new Date().toISOString();
  if (!mr.ok || res.events_received !== events.length) {
    const detail = `meta ${mr.status} code ${res.error?.code ?? 'none'}: ${(res.error?.message || '').slice(0, 160)}`;
    for (const id of ids) await db.prepare('INSERT OR REPLACE INTO meta_crm_sync (id, kind, sent_at, status, detail) VALUES (?,?,?,?,?)').bind('klaviyo:' + id, 'subscribed', now, 'failed', detail).run();
    return { checked: profiles.length, sent: 0, error: detail };
  }
  for (const id of ids) await db.prepare('INSERT OR REPLACE INTO meta_crm_sync (id, kind, sent_at, status, detail) VALUES (?,?,?,?,?)').bind('klaviyo:' + id, 'subscribed', now, 'sent', 'events_received ok').run();
  await db.prepare("UPDATE meta_crm_sync SET detail=?, sent_at=? WHERE id='cursor'").bind(newest, now).run();
  return { checked: profiles.length, sent: events.length };
}

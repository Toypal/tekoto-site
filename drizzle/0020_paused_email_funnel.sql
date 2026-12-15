CREATE TABLE IF NOT EXISTS funnel_bookings (
 uid TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL, start_at TEXT NOT NULL,
 end_at TEXT NOT NULL, timezone TEXT NOT NULL, status TEXT NOT NULL, previous_uid TEXT,
 provider_updated_at TEXT NOT NULL, manage_url TEXT NOT NULL, outcome TEXT, notes TEXT,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS funnel_booking_email ON funnel_bookings(email,start_at);
CREATE TABLE IF NOT EXISTS funnel_retired_bookings (
 uid TEXT PRIMARY KEY, replaced_by TEXT NOT NULL, retired_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS funnel_inbox (
 id TEXT PRIMARY KEY, trigger_event TEXT NOT NULL, booking_uid TEXT NOT NULL,
 email TEXT NOT NULL, created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS funnel_outbox (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL,
 payload_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0,
 lease_at TEXT, updated_at TEXT NOT NULL, error_code TEXT
);
CREATE TABLE IF NOT EXISTS funnel_contact_holds (
 email TEXT PRIMARY KEY, hold INTEGER NOT NULL DEFAULT 1, reason TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS funnel_attention (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, href TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS funnel_staging (
 id TEXT PRIMARY KEY, provider_id TEXT NOT NULL, created_at TEXT NOT NULL
);

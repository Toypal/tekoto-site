CREATE TABLE IF NOT EXISTS tally_form_leads (
 submission_id TEXT PRIMARY KEY NOT NULL, respondent_id TEXT NOT NULL, form_id TEXT NOT NULL, created_at TEXT NOT NULL,
 name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, location TEXT NOT NULL, van TEXT NOT NULL, timing TEXT NOT NULL,
 interests TEXT NOT NULL, notes TEXT NOT NULL, details_json TEXT NOT NULL, notice TEXT NOT NULL, permission_state TEXT NOT NULL DEFAULT 'review_required', import_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tally_form_leads_email ON tally_form_leads(email);
CREATE TABLE IF NOT EXISTS tally_lead_imports (id TEXT PRIMARY KEY NOT NULL, filename TEXT NOT NULL, actor TEXT NOT NULL, imported_at TEXT NOT NULL, submitted_count INTEGER NOT NULL, new_count INTEGER NOT NULL);

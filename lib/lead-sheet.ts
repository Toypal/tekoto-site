import {env} from 'cloudflare:workers';

// Copies each website lead into the "Tekoto lead Nov 2026" Google Sheet
// (tabs "Website brochure" and "Rental requests") through a small Apps Script
// web app owned by info@tekoto.com. Does nothing until both secrets exist.
// Never blocks or fails the visitor's request.
type Tab = 'Website brochure' | 'Rental requests';

export async function logLeadToSheet(tab: Tab, lead: {name: string; email: string; phone: string; source: string}) {
  const url = (env as any).TEKOTO_SHEET_WEBHOOK_URL as string | undefined;
  const secret = (env as any).TEKOTO_SHEET_WEBHOOK_SECRET as string | undefined;
  if (!url || !secret) return false;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({secret, tab, created_time: new Date().toISOString(), full_name: lead.name, email: lead.email, phone_number: lead.phone, source: lead.source, lead_status: 'new'}),
      redirect: 'follow',
    });
    return res.ok;
  } catch {
    console.error('Lead sheet copy needs review');
    return false;
  }
}

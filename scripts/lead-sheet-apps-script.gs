// Paste into the "Tekoto lead Nov 2026" sheet: Extensions > Apps Script.
// Set Project Settings > Script properties: SHEET_SECRET = (same value as the
// Cloudflare secret TEKOTO_SHEET_WEBHOOK_SECRET). Never paste the value in chat.
// Deploy > New deployment > Web app, execute as me, access: anyone.
// Put the web app URL into the Cloudflare secret TEKOTO_SHEET_WEBHOOK_URL.
var TABS = ['Website brochure', 'Rental requests'];
var COLS = ['created_time', 'full_name', 'email', 'phone_number', 'source', 'lead_status'];

function doPost(e) {
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  try {
    var d = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('SHEET_SECRET');
    if (!secret || d.secret !== secret) return out({ok: false});
    if (TABS.indexOf(d.tab) < 0) return out({ok: false});
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(d.tab);
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      sh.appendRow(COLS.map(function (c) {
        var v = String(d[c] == null ? '' : d[c]).slice(0, 300);
        return /^[=+\-@]/.test(v) ? "'" + v : v; // stop formula injection
      }));
    } finally { lock.releaseLock(); }
    return out({ok: true});
  } catch (err) { return out({ok: false}); }
}

// Deployed in the info@tekoto.com Google Apps Script project.
// TEKOTO_SHARED_SECRET is a Script Property, not source code.
const OWNER_INBOX = 'info@tekoto.com';

function doPost(e) {
  const reply = value => ContentService.createTextOutput(value);
  if (!e || !e.postData || !e.postData.contents || e.postData.contents.length > 200000) return reply('invalid');
  let data;
  try { data = JSON.parse(e.postData.contents); } catch (_) { return reply('invalid'); }
  const key = PropertiesService.getScriptProperties().getProperty('TEKOTO_SHARED_SECRET');
  if (!key || typeof data.secret !== 'string' || data.secret !== key) return reply('denied');
  if (data.event === 'capabilities') return reply('tekoto-documents-v1');
  if (!['queue_paid', 'stage_updated', 'customer_queue_confirmation', 'customer_login_code', 'customer_document_email'].includes(data.event)) return reply('invalid');
  const clean = value => String(value == null ? '' : value).replace(/[\r\n\t]+/g, ' ').slice(0, 300);
  if (data.event === 'customer_document_email') {
    const to = clean(data.recipient).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 254 || typeof data.body !== 'string' || !data.body || data.body.length > 80000) return reply('invalid');
    const deliveryKey = clean(data.deliveryKey);
    if (!/^[a-zA-Z0-9_-]{8,120}$/.test(deliveryKey)) return reply('invalid');
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return reply('busy');
    try {
      const properties = PropertiesService.getScriptProperties();
      const key = 'mail_' + deliveryKey;
      if (properties.getProperty(key)) return reply('sent');
      const mail = {to, subject: clean(data.subject), body: data.body, name: 'Tekoto', replyTo: OWNER_INBOX};
      // Optional branded version; the plain text body is always sent as well.
      if (typeof data.html === 'string' && data.html && data.html.length <= 100000) mail.htmlBody = data.html;
      // Owner alerts only: reply straight to the customer who wrote in.
      const replyTo = clean(data.replyTo).toLowerCase();
      if (to === OWNER_INBOX && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo) && replyTo.length <= 254) mail.replyTo = replyTo;
      MailApp.sendEmail(mail);
      properties.setProperty(key, new Date().toISOString());
      return reply('sent');
    } finally { lock.releaseLock(); }
  }
  if (data.event === 'customer_login_code') {
    const to = clean(data.recipient).toLowerCase();
    const code = clean(data.code);
    const loginId = clean(data.loginId);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 254 || !/^\d{6}$/.test(code)) return reply('invalid');
    const codeUrl = /^[0-9a-f-]{36}$/.test(loginId) ? 'https://tekoto.com/my-tekoto?login=' + loginId : 'https://tekoto.com/my-tekoto';
    MailApp.sendEmail({ to, subject: 'Your Tekoto sign-in code: open your account', body: [
      'Hi,',
      '',
      'Your one-time Tekoto sign-in code is: ' + code,
      '',
      'Enter your code: ' + codeUrl,
      '',
      'The code expires in 10 minutes. The link works in another browser or on your phone.',
      'If you did not request this code, ignore this email.',
      '',
      'Questions? Reply to this email, WhatsApp us on +44 7355 468973 (https://wa.me/447355468973) or book a 15-minute call: https://cal.com/tekoto-van-camper-consultation/15min?cal.tz=Europe/London',
      'Sam, Tekoto',
      '',
      'Heartoid Ltd, company 14102802'
    ].join('\n'), name: 'Tekoto', replyTo: OWNER_INBOX });
    return reply('sent');
  }
  const queue = Number(data.queue);
  if (!Number.isSafeInteger(queue) || queue < 13) return reply('invalid');

  if (data.event === 'customer_queue_confirmation') {
    const to = clean(data.recipient).toLowerCase();
    const reference = clean(data.reference);
    const amountPaidPence = Number(data.amountPaidPence);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 254) return reply('invalid');
    if (!/^TK-Q-\d{6}-[A-F0-9]{8}$/.test(reference) || !reference.includes(String(queue).padStart(6, '0'))) return reply('invalid');
    if (!Number.isSafeInteger(amountPaidPence) || amountPaidPence < 0) return reply('invalid');
    const body = [
      'Hello,',
      '',
      'Your Tekoto queue payment is confirmed.',
      '',
      'Queue place: #' + queue,
      'Reference: ' + reference,
      'Amount paid: £' + (amountPaidPence / 100).toFixed(2),
      'Your account: https://tekoto.com/my-tekoto',
      '',
      ...(['January 2027 target batch', 'February 2027 delivery queue'].includes(data.cohort) ? ['Delivery queue: ' + clean(data.cohort) + '. Estimated, not guaranteed.'] : []),
      '',
      'NEXT STEP',
      'We will email you within the next week to explain the next stage. Before a product order, we will confirm your van dimensions, specification, price, payment deadlines and delivery window.',
      '',
      'YOUR QUEUE PAYMENT',
      'The £99 reserves a queue place, not a product order. It is refundable before you accept a product order, or credited toward your first 45% payment if you proceed.',
      'Later payments must meet the deadlines in your written offer. A missed deadline may release your batch place; a later place is subject to availability.',
      '',
      'Keep this reference. For help or a refund request, reply to this email. Approved refunds go to the original payment method.',
      '',
      'Tekoto · Heartoid Ltd',
      'info@tekoto.com',
      'https://tekoto.com/'
    ].join('\n');
    MailApp.sendEmail({ to, subject: 'Your Tekoto queue place #' + queue + ' · ' + reference, body, name: 'Tekoto', replyTo: OWNER_INBOX });
    return reply('sent');
  }

  const lines = [
    'Queue: #' + queue,
    'Event: ' + data.event,
    'Customer: ' + clean(data.name),
    'Email: ' + clean(data.email),
    'Phone: ' + clean(data.phone),
    'Van: ' + clean(data.van),
    'Fulfilment: ' + clean(data.delivery),
    'Payment provider: ' + clean(data.provider),
    'Paid at: ' + clean(data.paidAt),
    'Stage: ' + clean(data.stage),
    'Delivery estimate: ' + clean(data.estimate)
  ];
  if (data.dates && typeof data.dates === 'object') {
    Object.keys(data.dates).filter(name => /^[a-z_]{1,30}$/.test(name)).slice(0, 12).forEach(name => {
      lines.push(name + ': ' + clean(data.dates[name]));
    });
  }
  MailApp.sendEmail(OWNER_INBOX, 'Tekoto queue #' + queue + ' — ' + data.event.replace('_', ' '), lines.join('\n'));
  return reply('sent');
}

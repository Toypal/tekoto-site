# TekoTo queue administration

The owner-only `/admin` page is the first operations panel. Its menu links to `/admin/report`, which lists paid customers, contact details, van and fulfilment choices, and manually recorded batch/payment dates. The planned later order stages are 45%, 45%, and 10%. The panel does not collect these later payments or place supplier orders. It sends owner alerts through the protected Google Workspace script when a live £99 queue place is allocated or an admin stage is saved.

## Refund procedure

1. Customer asks via `info@tekoto.com`. Confirm their queue number and payment email against the dashboard and provider transaction.
2. Record the request in `/admin`. This does not send money.
3. Verify that no later product order has been accepted or 45% payment recorded, and type the queue number to submit a full £99 refund to the original Stripe or PayPal payment method.
4. Check the provider's final status. A submitted or pending refund is not necessarily settled. If the panel says `review_required`, reconcile with the provider dashboard before any retry; never initiate a second payment manually without checking.

Refunds are never automatic. The admin API records who changed a stage and who submitted a refund. The Stripe key is server-side and restricted at the Stripe permission level, although Stripe groups refund write permission with broader Charges and Refunds write access. Application code only initiates the exact £99 queue refund after owner sign-in and explicit per-record confirmation.

## Live payment safeguards

- `TEKOTO_CHECKOUT_OPEN=true` is required for either provider; leave it unset/false during testing.
- Stripe additionally requires a live webhook signing secret. Its signed `checkout.session.completed` event allocates a live place even if the buyer closes their browser. The return page is a second idempotent allocation path.
- PayPal captures the approved order only on the return page; a buyer who does not complete that return has not paid. The capture ID is stored for a future manual refund.
- The live ledger is separate from the sandbox ledger; its first website allocation is #13. Places #1–12 were arranged outside the website and are not recreated here.
- A £99 payment does not start a delivery estimate. Later dates are entered manually after a batch is offered and the first 45% order payment is confirmed.
- The sender is the `TekoTo owner payment alerts` Google Apps Script owned by `info@tekoto.com`. Its web-app URL and matching secret are stored in protected Sites runtime settings, not in this repository. Owner alerts go to `info@tekoto.com`; a separate queue confirmation goes to the paid customer's recorded email address. A failed email must not cancel a paid queue place. Test both routes from `/admin` after deployment.
- Customer confirmation is attempted once after a verified live £99 payment. The report shows `sent`, `review_required`, or `not attempted`. Never retry `review_required` automatically: the sender may have accepted the email before a timeout. Check Google sent mail first, then reconcile manually. Later-stage customer notices are not yet automatic.

## Introductory code

- `TEKOTO2000` reduces only the later two-module system price from £9,995 to £7,995 including VAT. The £99 queue payment stays £99, and the new instalments cover the product only. New offers state collection by appointment in Felixstowe or Southampton. Confirm the exact address with the appointment. Only reservations previously promised an address in their offer require the shared collection-address field. For new terms, home delivery is a separate, optional postcode quote after final payment. Preserve delivery prices previously recorded in reservations.
- The first ten code checkouts hold a place temporarily. Only verified £99 payments become paid code redemptions. An abandoned checkout releases its hold after four hours. Stripe promotional checkouts expire after three hours; PayPal orders normally cease to be capturable after three hours.
- `/admin` shows paid redemptions and temporary holds and can close or reopen remaining capacity. Do not advertise a live remaining count without checking both.
- The suggested later £1,000-off code for 20 further customers is not active. Decide whether to launch it only after assessing the first ten's conversion and unit economics.

## Test-period chat and future read-only AI access

The guided FAQ chat and message form are live. Customer messages appear in `/admin/support`; the owner replies by email. A chat message does not verify identity, record a refund request, or authorize a refund.

Do not grant an AI assistant direct database or payment-provider credentials. A later AI module may call a narrow, authenticated, read-only customer-support API that exposes only necessary order/queue fields, with per-user authorization and redaction of private contact/payment IDs. It must have no route to `/api/admin/queue` and no ability to issue refunds, edit dates, or promise a delivery date. The human owner remains responsible for refunds and batch decisions. Select an AI provider only after comparing privacy, UK data processing, integrations, cost, and export options.

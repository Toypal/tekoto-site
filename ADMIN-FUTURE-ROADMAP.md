# TekoTo admin roadmap — recorded 20 October 2026

This file records future requests. It is not a claim that these features are live.

## Support and refunds — later phase

The test-period guided support chat and owner-only support inbox are live. It is not an AI agent or live human chat. Visitors can submit questions; the owner replies by email. Chat does not trigger a refund.

- Add an AI-assisted FAQ chat, similar in presentation to the ToyPal chat. Restrict answers to approved TekoTo content and provide a human support handoff.
- Extend the live queue confirmation into a full customer account and later-order email sequence, with monitored delivery failures. The current verified £99 receipt already generates a unique queue reference and attempts one Google Workspace confirmation.
- Let customers request a refund through chat by supplying that reference and answering identity checks. Match against the payment record before creating a request. Name, surname, and email alone must not authorize money movement.
- Show an action beside that customer's name only after a refund request has been matched and reviewed. The owner approves and issues any refund manually through the existing provider controls. Do not automatically refund.
- Keep a full audit trail of chat handoff, identity-matching result, owner action, provider response, and any reconciliation needed.

## Notifications — later phase

- Add a notification icon at the top right with an unread count.
- Add a Notification centre in the left/hamburger menu. Keep separate entries for separate refund requests.
- Clicking a notification marks it read, clears it from the unread count, and opens the exact customer record and refund request.
- Retain read items in a searchable history/archive; do not delete them merely because they were opened.
- Add email delivery for important owner notifications, with retries and visible failure state.

## Extensible admin structure

- Use a modular navigation and permissions model so later sections can be added without changing payment/refund authority.
- Possible later modules: accounting and finance, CRM and Xero connections, customer search and history, inventory, executive dashboard, active orders, delivered-this-month reporting, and ordering-system/email automation.
- Any future AI support integration should receive a read-only, least-privilege view of approved FAQ and order status. It must never receive payment keys or direct refund authority.

## Current scope boundary

The paid-queue customer report, contact plausibility checks, concise payment copy, owner alerts, verified-payment customer queue confirmation, and guided support chat are in the current implementation. The AI assistant, customer self-service refund-request workflow, notification centre, later-order email sequence, and future business modules remain deferred.

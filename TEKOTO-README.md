# TekoTo UK interactive prototype

This is a private, fictional demonstration of the proposed customer and administrator journeys. It is a reviewable prototype, not a live commerce system.

## Start reviewing

Use the hosted private Site. Choose a large panel van, configure the two-module system and review the planning total before the simulated £99 queue step. **Try the sample** loads a fictional large van without reserving or charging. In **Demo admin**, record a fit decision and simulate a slot offer before creating a final Configuration Record. No real queue place, order or payment exists. The demo state stays in the browser; contact details are not persisted. **Reset demo** clears only this prototype's stored data.

The static entry point is `dist/index.html`. Serve the `dist` folder with any local HTTP server. There are no npm dependencies or build steps. Source and hosted assets are the same files.

## Included

- Product education, low-friction large-van screening (EV and non-EV), configuration before the refundable queue simulation, and exact-fit review before ordering.
- A device-local My TekoTo account demonstration (no authentication).
- Finish, equipment, delivery and review steps with VAT-inclusive totals.
- Dependencies, unavailable options, additions, supported deductions, illustrative mass and connected power demand.
- Numbered and versioned frozen Configuration Records with SHA-256 content digests, recorded demo approval and downloadable HTML / browser print-to-PDF.
- Reservation credit at the 30% stage, separate written Order Acceptance and production acknowledgement.
- 55% payment gated by passed inspection, closed material defects, carrier evidence confirming departure from China and a separate demo reviewer.
- 15% payment gated by UK arrival, incoming QA, working functions, handover readiness and a separate demo reviewer.
- Catalogue editing: options, SKUs, activation, prices, dependencies, deduction proof, evidence references, technical demo values, core price and finish availability.
- Payment history, reservation refunds, activity history and JSON export.

## Data and visual limits

Planning prices come from the supplied 12 September 2026 launch pack. Mass, electrical demand, lead-time effects and the £250 delivery quotation are fictional demonstration values. Catalogue approval flags are demonstration states, not evidence of real product approval. The schematic changes with selections but is not a dimensional drawing or colour-accurate product visual. Accurate supplier CAD, photography, approved samples and technical evidence remain launch dependencies.

The landscape is an AI-generated mood image with no product claims. Built-in ImageGen prompt: “Use case: photorealistic-natural. Asset type: editorial mood photograph for a UK removable camper equipment website prototype; landscape only, not product evidence. A quiet British coastal road curving above the sea and a green rugged headland. Cinematic but natural outdoor editorial photography with believable terrain and subtle photographic texture. Wide landscape 3:2 composition. The road forms a gentle visual line through rugged grass-covered coastal land above a blue-grey sea, with a distant headland and open sky. Soft blue-grey daylight, calm and quietly adventurous, natural overcast British weather. No vans, vehicles, people, products, logos, lettering, text or watermarks. Photographic landscape only.”

## Current website photography

The homepage and configurator reference panel now use four photographs from tekoto.com. MEDIA-SOURCES.md records their source URLs and placements. These are reference photos, not exact configuration visuals. The original generated landscape described above is retained but no longer displayed.

## Production work still required

The reviewed blueprint remains the production implementation brief. Move the approved experience into the chosen application stack, server database, authenticated customer portal and role-controlled administration. Integrate Stripe test mode before any live payments. Store immutable records, approvals, files and event history on the server; replace the prototype’s local storage. Add actual uploads, malware checking, emails, durable PDFs, refund/cancellation cases, reviewed Change Orders, audit controls, accessibility testing, backups and operational monitoring.

No real payment processor, supplier, carrier or messaging service is connected. The prototype does not send submitted data anywhere. Use fictional contact and delivery details for review. User-entered text is escaped before display. The private hosting login restricts access to the Site but does not replace the future application’s customer/admin authentication.

All contractual copy, reservation refund cutoff, payment-button wording, cancellation terms and order formation require UK consumer-solicitor review. No payment is unconditionally non-refundable. Statutory rights remain unaffected.

## Review scenarios

1. Choose a van and configure before the £99 step; then accept compatibility and simulate a slot offer in Demo admin.
2. Add the fridge: its electrical dependency is added to the total. Attempt to remove the dependency first: the action is rejected.
3. Approve a record; change the catalogue: the existing record retains its original snapshot.
4. Pay to 30%; verify production waits for separate acceptance.
5. Leave one shipment requirement incomplete: the 55% button remains unavailable.
6. Complete shipment checks and pay 55%; leave a working-function check incomplete: the final 15% remains unavailable.
7. Add/deactivate an option or finish in the catalogue and view the changed configurator.
8. Decline compatibility and verify the reservation refund ledger.

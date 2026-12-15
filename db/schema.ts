import {sql} from 'drizzle-orm';
import { sqliteTable, text, integer, uniqueIndex } from "drizzle-orm/sqlite-core";

// A catalogue request is not consent to a marketing list or a paid queue place.
export const catalogueRequests = sqliteTable("catalogue_requests", {
  email: text("email").primaryKey(), requestedAt: integer("requested_at").notNull(),
  lastAttempt: integer("last_attempt").notNull(), sentAt: integer("sent_at"),
  deliveryKey: text("delivery_key").notNull(), source: text("source").notNull(),
  variant: text("variant").notNull(), notice: text("notice").notNull(),
});
export const catalogueLimits = sqliteTable("catalogue_limits", {
  bucket: text("bucket").primaryKey(), until: integer("until_ms").notNull(), hits: integer("hits").notNull(),
});

export const orderWorkflows = sqliteTable("order_workflows", {
  queueNumber: integer("queue_number").primaryKey(), stateJson: text("state_json").notNull(), revision: integer("revision").notNull().default(0), updatedAt: text("updated_at").notNull(),
});
export const standardOfferSettings = sqliteTable("standard_offer_settings", {
  id:integer("id").primaryKey(), revision:text("revision").notNull(),
  drawingVersion:text("drawing_version").notNull(), collectionPoint:text("collection_point").notNull(),
  returnsAddress:text("returns_address").notNull(), returnEstimate:text("return_estimate").notNull()
});
export const customerMailJobs = sqliteTable("customer_mail_jobs", {
  id:text("id").primaryKey(),queueNumber:integer("queue_number").notNull(),recipient:text("recipient").notNull(),subject:text("subject").notNull(),body:text("body").notNull(),status:text("status").notNull(),attempts:integer("attempts").notNull().default(0),updatedAt:text("updated_at").notNull(),
});
export const trackingDeliveries = sqliteTable("tracking_deliveries", {
  id:text("id").primaryKey(),attemptId:text("attempt_id").notNull(),provider:text("provider").notNull(),status:text("status").notNull(),detail:text("detail").notNull(),updatedAt:text("updated_at").notNull(),
});

export const checkoutAttempts = sqliteTable("checkout_attempts", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull(),
  providerReference: text("provider_reference").unique(),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  selectionJson: text("selection_json").notNull(),
  createdAt: text("created_at").notNull(),
  mode: text("mode").notNull().default("sandbox"),
});

export const queueEntries = sqliteTable("queue_entries", {
  queueNumber: integer("queue_number").primaryKey(),
  attemptId: text("attempt_id").notNull(),
  provider: text("provider").notNull(),
  providerPaymentId: text("provider_payment_id").notNull(),
  paidAt: text("paid_at").notNull(),
}, (table) => [
  uniqueIndex("queue_attempt_unique").on(table.attemptId),
  uniqueIndex("queue_payment_unique").on(table.provider, table.providerPaymentId),
]);

// The existing queue_entries table is the sandbox ledger. Live customers must
// never inherit numbers used by test payments (including sandbox #13).
export const liveQueueEntries = sqliteTable("live_queue_entries", {
  queueNumber: integer("queue_number").primaryKey(),
  attemptId: text("attempt_id").notNull(),
  provider: text("provider").notNull(),
  providerPaymentId: text("provider_payment_id").notNull(),
  paidAt: text("paid_at").notNull(),
}, (table) => [
  uniqueIndex("live_queue_attempt_unique").on(table.attemptId),
  uniqueIndex("live_queue_payment_unique").on(table.provider, table.providerPaymentId),
]);

export const contactVerifications = sqliteTable("contact_verifications", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  emailVerifiedAt: text("email_verified_at"),
  phoneVerifiedAt: text("phone_verified_at"),
  emailSentAt: text("email_sent_at"),
  smsSentAt: text("sms_sent_at"),
  emailSends: integer("email_sends").notNull().default(0),
  smsSends: integer("sms_sends").notNull().default(0),
  createdAt: text("created_at").notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const promoReservations = sqliteTable("promo_reservations", {
  attemptId: text("attempt_id").primaryKey(),
  code: text("code").notNull(),
  status: text("status").notNull(),
  discountPence: integer("discount_pence").notNull(),
  createdAt: text("created_at").notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const promoSettings = sqliteTable("promo_settings", {
  code: text("code").primaryKey(),
  enabled: integer("enabled").notNull(),
  discountPence: integer("discount_pence").notNull().default(200000),
  maxRedemptions: integer("max_redemptions"),
  createdAt: text("created_at").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const liveQueueAdmin = sqliteTable("live_queue_admin", {
  queueNumber: integer("queue_number").primaryKey(),
  stage: text("stage").notNull().default("queued"),
  invitedAt: text("invited_at"),
  offerDueAt: text("offer_due_at"),
  firstPaidAt: text("first_paid_at"),
  secondDueAt: text("second_due_at"),
  secondPaidAt: text("second_paid_at"),
  finalDueAt: text("final_due_at"),
  finalPaidAt: text("final_paid_at"),
  deliveryEstimate: text("delivery_estimate"),
  refundRequestedAt: text("refund_requested_at"),
  refundProviderId: text("refund_provider_id"),
  refundStatus: text("refund_status"),
  updatedAt: text("updated_at").notNull(),
});

export const adminAudit = sqliteTable("admin_audit", {
  id: text("id").primaryKey(),
  queueNumber: integer("queue_number").notNull(),
  actorEmail: text("actor_email").notNull(),
  action: text("action").notNull(),
  detailsJson: text("details_json").notNull(),
  createdAt: text("created_at").notNull(),
});

export const supportTickets = sqliteTable("support_tickets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  queueNumber: integer("queue_number"),
  topic: text("topic").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"),
  createdAt: text("created_at").notNull(),
});

export const queueConfirmationEmails = sqliteTable("queue_confirmation_emails", {
  queueNumber: integer("queue_number").primaryKey(),
  reference: text("reference").notNull().unique(),
  recipient: text("recipient").notNull(),
  status: text("status").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// One-time email proof is separate from the pre-checkout double-entry check.
export const customerLoginChallenges = sqliteTable("customer_login_challenges", {
  email: text("email").primaryKey(),
  loginId: text("login_id").unique(),
  codeHash: text("code_hash").notNull(),
  expiresAt: text("expires_at").notNull(),
  sentAt: text("sent_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  sends: integer("sends").notNull().default(1),
  windowStartedAt: text("window_started_at").notNull(),
});

export const customerSessions = sqliteTable("customer_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  email: text("email").notNull(),
  createdAt: text("created_at").notNull(),
  expiresAt: text("expires_at").notNull(),
});

// Double opt-in website brochure leads; separate from legacy catalogue-only requests.
export const websiteBrochureLeads = sqliteTable('website_brochure_leads', {
 id:text('id').primaryKey(), email:text('email').notNull().unique(), name:text('name').notNull(),
 tokenHash:text('token_hash').notNull().unique(), unsubscribeHash:text('unsubscribe_hash').notNull().unique(),
 expiresAt:integer('expires_at').notNull(), requestedAt:integer('requested_at').notNull(),
 lastAttempt:integer('last_attempt').notNull(), verificationSentAt:integer('verification_sent_at'),
 verifiedAt:integer('verified_at'), brochureSentAt:integer('brochure_sent_at'), stoppedAt:integer('stopped_at'),
 consentVersion:text('consent_version').notNull(), selectionJson:text('selection_json').notNull().default('{}')
});

export const reservationAccounts=sqliteTable('reservation_accounts',{
 queueNumber:integer('queue_number').primaryKey(),attemptId:text('attempt_id').notNull().unique(),
 stateJson:text('state_json').notNull(),revision:integer('revision').notNull().default(0),updatedAt:text('updated_at').notNull()
});
export const reservationPayments=sqliteTable('reservation_payments',{
 id:text('id').primaryKey(),queueNumber:integer('queue_number').notNull(),stage:text('stage').notNull(),provider:text('provider').notNull(),amount:integer('amount').notNull(),
 status:text('status').notNull(),requestJson:text('request_json').notNull(),providerReference:text('provider_reference').unique(),checkoutUrl:text('checkout_url'),
 providerPaymentId:text('provider_payment_id').unique(),createdAt:text('created_at').notNull(),expiresAt:text('expires_at').notNull(),paidAt:text('paid_at')
},table=>[uniqueIndex('reservation_stage_active').on(table.queueNumber,table.stage).where(sql`status IN ('creating','open','paid')`)]);

// Private operations entities. Commercial payloads never enter public assets.
const towerTable=(name:string)=>sqliteTable(name,{id:text('id').primaryKey(),batchId:text('batch_id').notNull(),payload:text('payload_json').notNull(),revision:integer('revision').notNull().default(0),updatedAt:text('updated_at').notNull()});
export const opsBatches=towerTable('ops_batches');
export const opsScenarios=towerTable('ops_scenarios');
export const opsSuppliers=towerTable('ops_suppliers');
export const opsQuotes=towerTable('ops_quotes');
export const opsQuoteLines=towerTable('ops_quote_lines');
export const opsActions=towerTable('ops_actions');
export const opsMilestones=towerTable('ops_milestones');
export const opsPayments=sqliteTable('ops_payments',{id:text('id').primaryKey(),batchId:text('batch_id').notNull(),payload:text('payload_json').notNull(),revision:integer('revision').notNull().default(0),updatedAt:text('updated_at').notNull(),evidenceKey:text('evidence_key').notNull().unique()});
export const opsRates=towerTable('ops_rates');
export const opsDocuments=sqliteTable('ops_documents',{id:text('id').primaryKey(),batchId:text('batch_id').notNull(),payload:text('payload_json').notNull(),revision:integer('revision').notNull().default(0),updatedAt:text('updated_at').notNull(),contentBase64:text('content_base64')});
export const opsApprovals=sqliteTable('ops_approvals',{id:text('id').primaryKey(),batchId:text('batch_id').notNull(),scenarioId:text('scenario_id').notNull(),stageId:text('stage_id').notNull(),quoteId:text('quote_id').notNull(),rationale:text('rationale').notNull(),actor:text('actor').notNull(),approvedAt:text('approved_at').notNull(),active:integer('active').notNull(),supersededAt:text('superseded_at')},t=>[uniqueIndex('ops_one_active_approval').on(t.batchId,t.scenarioId,t.stageId).where(sql`active=1`)]);
export const opsAudit=sqliteTable('ops_audit',{id:text('id').primaryKey(),batchId:text('batch_id').notNull(),actor:text('actor').notNull(),action:text('action').notNull(),details:text('details_json').notNull(),createdAt:text('created_at').notNull()});
export const opsReceiptLinks=sqliteTable('ops_receipt_links',{receiptId:text('receipt_id').primaryKey(),batchId:text('batch_id').notNull(),linkedAt:text('linked_at').notNull(),actor:text('actor').notNull()});

// Admin email authentication is separate from customer accounts and platform sign-in.
export const adminLoginChallenges=sqliteTable('admin_login_challenges',{
 email:text('email').primaryKey(),loginId:text('login_id').notNull().unique(),codeHash:text('code_hash').notNull(),expiresAt:text('expires_at').notNull(),sentAt:text('sent_at').notNull(),attempts:integer('attempts').notNull().default(0),sends:integer('sends').notNull().default(0),windowStartedAt:text('window_started_at').notNull()
});
export const adminSessions=sqliteTable('admin_sessions',{
 tokenHash:text('token_hash').primaryKey(),email:text('email').notNull(),createdAt:text('created_at').notNull(),lastSeenAt:text('last_seen_at').notNull(),expiresAt:text('expires_at').notNull()
});

// Per-administrator unread state survives sign-out and other devices.
export const adminNotificationReads=sqliteTable('admin_notification_reads',{
 id:integer('id').primaryKey({autoIncrement:true}),eventId:text('event_id').notNull(),adminEmail:text('admin_email').notNull(),readAt:text('read_at').notNull()
},t=>[uniqueIndex('admin_notification_read_unique').on(t.eventId,t.adminEmail)]);

// Private Meta Instant Form records. A form enquiry is not proof of a website marketing opt-in.
export const metaFormLeads=sqliteTable('meta_form_leads',{
 leadId:text('lead_id').primaryKey(),formId:text('form_id').notNull(),formName:text('form_name').notNull(),createdAt:text('created_at').notNull(),name:text('name').notNull(),email:text('email').notNull(),phone:text('phone').notNull(),van:text('van').notNull(),timing:text('timing').notNull(),platform:text('platform').notNull(),campaignId:text('campaign_id').notNull(),campaignName:text('campaign_name').notNull(),adId:text('ad_id').notNull(),adName:text('ad_name').notNull(),importId:text('import_id').notNull()
},t=>[uniqueIndex('meta_form_lead_id_unique').on(t.leadId)]);
export const metaLeadImports=sqliteTable('meta_lead_imports',{
 id:text('id').primaryKey(),filename:text('filename').notNull(),actor:text('actor').notNull(),importedAt:text('imported_at').notNull(),submittedCount:integer('submitted_count').notNull(),newCount:integer('new_count').notNull()
});

// Single-use account invitations, issued only after a verified reservation payment.
export const customerAccessLinks=sqliteTable('customer_access_links',{
 tokenHash:text('token_hash').primaryKey(),queueNumber:integer('queue_number').notNull(),email:text('email').notNull(),createdAt:text('created_at').notNull(),expiresAt:text('expires_at').notNull(),usedAt:text('used_at')
});

// Paused email-funnel integration: booking history, durable delivery, and owner holds.
export const funnelBookings=sqliteTable('funnel_bookings',{
 uid:text('uid').primaryKey(),email:text('email').notNull(),name:text('name').notNull(),startAt:text('start_at').notNull(),endAt:text('end_at').notNull(),timezone:text('timezone').notNull(),status:text('status').notNull(),previousUid:text('previous_uid'),providerUpdatedAt:text('provider_updated_at').notNull(),manageUrl:text('manage_url').notNull(),outcome:text('outcome'),notes:text('notes'),updatedAt:text('updated_at').notNull()
});
export const funnelRetiredBookings=sqliteTable('funnel_retired_bookings',{uid:text('uid').primaryKey(),replacedBy:text('replaced_by').notNull(),retiredAt:text('retired_at').notNull()});
export const funnelInbox=sqliteTable('funnel_inbox',{id:text('id').primaryKey(),triggerEvent:text('trigger_event').notNull(),bookingUid:text('booking_uid').notNull(),email:text('email').notNull(),createdAt:text('created_at').notNull(),status:text('status').notNull().default('pending')});
export const funnelOutbox=sqliteTable('funnel_outbox',{id:text('id').primaryKey(),kind:text('kind').notNull(),email:text('email').notNull(),name:text('name').notNull(),payloadJson:text('payload_json').notNull(),status:text('status').notNull().default('pending'),attempts:integer('attempts').notNull().default(0),leaseAt:text('lease_at'),updatedAt:text('updated_at').notNull(),errorCode:text('error_code')});
export const funnelContactHolds=sqliteTable('funnel_contact_holds',{email:text('email').primaryKey(),hold:integer('hold').notNull().default(1),reason:text('reason').notNull(),updatedAt:text('updated_at').notNull()});
export const funnelAttention=sqliteTable('funnel_attention',{id:text('id').primaryKey(),title:text('title').notNull(),body:text('body').notNull(),href:text('href').notNull(),createdAt:text('created_at').notNull()});
export const funnelStaging=sqliteTable('funnel_staging',{id:text('id').primaryKey(),providerId:text('provider_id').notNull(),createdAt:text('created_at').notNull()});

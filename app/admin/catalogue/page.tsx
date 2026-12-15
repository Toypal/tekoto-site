import {requireAdminUser} from '../../../lib/admin-auth';
import {isOwner} from '../../../lib/admin';
import {db} from '../../../lib/checkout';
import {brochureContacts,type EarlierRequest,type BrochureSignup} from '../../../lib/admin-brochure';
import TallyImport from './tally-import';
import type {TallyLead} from '../../../lib/tally-leads';
import type {MetaLead} from '../../../lib/meta-leads';
import type {Booking} from '../../../lib/funnel-core';
import CustomerContacts from './contacts';
import MetaImport from './meta-import';
import './catalogue-admin.css';
import brochure from '../../../lib/brochure-document.json';
export const dynamic='force-dynamic';
export default async function CatalogueRequests({searchParams}:{searchParams?:Promise<{added?:string;existing?:string;tallyAdded?:string}>}={}){
 const user=await requireAdminUser('/admin/catalogue');if(!isOwner(user))return <main><h1>Access denied</h1></main>;
 const [earlier,signups,meta,lastImport,bookings,tally,params]=await Promise.all([
 db().prepare('SELECT email,requested_at,sent_at,source,variant FROM catalogue_requests ORDER BY requested_at DESC').all<EarlierRequest>(),
 db().prepare('SELECT name,email,selection_json,requested_at,verification_sent_at,verified_at,brochure_sent_at,stopped_at FROM website_brochure_leads ORDER BY requested_at DESC').all<BrochureSignup>(),
 db().prepare('SELECT * FROM meta_form_leads ORDER BY created_at').all<MetaLead>(),
 db().prepare('SELECT imported_at FROM meta_lead_imports ORDER BY imported_at DESC LIMIT 1').first<{imported_at:string}>(),
 db().prepare('SELECT * FROM funnel_bookings ORDER BY start_at DESC').all<Booking>(),db().prepare('SELECT * FROM tally_form_leads ORDER BY created_at').all<TallyLead>(),searchParams||Promise.resolve({} as {added?:string;existing?:string;tallyAdded?:string})
 ]);
 const contacts=brochureContacts(earlier.results,signups.results,meta.results,bookings.results,tally.results),metaCount=contacts.filter(r=>r.channels.includes('meta')).length,websiteCount=contacts.filter(r=>r.channels.includes('website')).length;
 return <main className="admin-brochure-page"><a className="admin-brochure-back" href="/admin">Administration</a><p className="admin-brochure-eyebrow">CUSTOMER RELATIONS</p><h1>Customer enquiries</h1><p className="admin-brochure-intro">Meta, website and Tally enquiries in one customer list, with each original submission retained.</p><p><a href="/api/admin/brochure" target="_blank" rel="noopener noreferrer">Review the current brochure (PDF)</a> · {brochure.pages} pages · finalised 6 December 2026</p>
 {params.added&&/^\d{1,4}$/.test(params.added)&&<p className="admin-meta-success" role="status">{Number(params.added)} Meta submissions added. {Number(params.existing)||0} already present. No emails sent.</p>}
 {params.tallyAdded&&/^\d{1,4}$/.test(params.tallyAdded)&&<p className="admin-meta-success" role="status">{Number(params.tallyAdded)} Tally submissions saved. {Number(params.existing)||0} already present. No emails sent or permissions changed.</p>}
 <section className="admin-brochure-box" aria-labelledby="brochure-contacts-heading"><header><div><h2 id="brochure-contacts-heading">All customer enquiries</h2><p>{contacts.length} contacts · {metaCount} from Meta forms · {websiteCount} from website brochures · {contacts.filter(r=>r.channels.includes('tally')).length} from Tally · {contacts.filter(r=>r.duplicateReview).length} need shared-phone review</p></div><MetaImport/><TallyImport/></header>
 <p className="admin-brochure-source-note">Source labels show where each enquiry was submitted. A person who used both channels has both labels. Website attribution does not establish which ad or referral brought them here.{lastImport&&<> Last Meta export imported: {new Date(lastImport.imported_at).toLocaleString('en-GB',{timeZone:'Europe/London'})}.</>} Meta exports are imported here; automatic Meta syncing is not connected.</p>
 <CustomerContacts contacts={contacts}/>
 <footer>Website follow-up emails require confirmed opt-in and stop on unsubscribe. A Meta form enquiry does not change that permission. Matching email addresses and Gmail aliases appear once; original Meta and Tally submissions stay recorded. Shared phone numbers across different emails are flagged for review, not merged or subscribed automatically.</footer></section></main>;
}

# Brevo enquiry integration and account setup

Prepared 2 December 2026. Uses the existing production `master` branch. No new branch, personal-contact import, marketing campaign send or live automation activation was performed.

## Account configuration

The Islah Web Service account has the Free marketing plan (300 emails/day). Its sending domain is authenticated and verified. Four owner-only branded email tests reached Gmail with SPF, DKIM and DMARC passing, rendered fallback greetings, and one-click unsubscribe headers.

Folder: **IWS | Customer acquisition** (1).

| List | ID | Purpose |
| --- | --- | --- |
| IWS \| Website enquiries | 20 | Operational inbound contact capture only |
| IWS \| Marketing consent verified | 21 | Manually reviewed, explicit marketing opt-ins only |
| IWS \| Customers onboarding | 22 | Manually approved customer engagements only |

| Segment | ID | Conditions |
| --- | --- | --- |
| IWS \| Consented marketing eligible | 1 | Email subscribed AND IWS_MARKETING_CONSENT true AND member of list 21 |
| IWS \| Email suppression review | 2 | Email campaigns blocklisted |

Custom fields: IWS_LEAD_SOURCE, IWS_SOURCE_PAGE, IWS_LIFECYCLE_STAGE, IWS_SERVICE_INTEREST, IWS_CONTACT_TYPE, IWS_CONSENT_SOURCE, IWS_CONSENT_AT (ISO timestamp text), IWS_CONSENT_VERSION, IWS_LAST_ENQUIRY_KEY, IWS_SUPPRESSION_REASON (text), and IWS_MARKETING_CONSENT (boolean).

Pipeline **IWS Client Sales**: New enquiry (10%), Qualified (25%), Discovery (50%), Proposal sent (65%), Negotiation (80%), Won and Lost. Probabilities are configuration defaults, not measured forecasts. Native automated deal creation requires a paid Sales Essentials or Sales Advanced package; no upgrade was purchased.

The cleanup check initially returned seven records: one identifiable external business contact and six email-blocklisted residual records without email addresses. No residual records were permanently deleted. Brevo test-list setup subsequently added the owner business address as an internal test contact (815); it is email-marketing-blocklisted, has an internal-only note, and belongs to none of the three acquisition lists. No other contacts were imported.

## Draft workflows and email templates

| Workflow | ID | Behaviour | Status |
| --- | --- | --- | --- |
| IWS \| Inbound enquiry management | 21 | List 20 entry; set source, assign account owner, notify owner internally | Inactive |
| IWS \| Consented lead nurturing | 19 | Eligible segment checked daily at 10:00 Asia/Dhaka; welcome, wait 3 days, research checklist; once per contact | Inactive |
| IWS \| Approved customer onboarding | 20 | Manual list 22 entry; set CUSTOMER lifecycle, welcome, wait 2 days, brief check; once per contact | Inactive |

Names above are literal Brevo names. Nurture exits immediately on an email-unsubscribe event and also checks IWS_MARKETING_CONSENT=false daily at 01:45 Asia/Dhaka. Manual withdrawal must also blocklist email/remove the contact from marketing eligibility, rather than only editing a consent field. No live workflow timing or exit behaviour is claimed from draft validation.

| Email | Source template | Workflow copy |
| --- | --- | --- |
| Nurture welcome | 26 | 30 |
| Research checklist | 27 | 31 |
| Onboarding welcome | 28 | 32 |
| Onboarding brief check | 29 | 33 |

The sender is the verified admin address on the business domain. The four source templates were tested through the Brevo editor because the connector's transactional test endpoint did not recognise these automation templates. A params-only server preview returned `Contact not found`; inbox tests verified successful rendering without using another person's record. A preview using the remaining external contact was blocked by automatic approval review and was not used.

## Server integration

`src/server/brevo-enquiries.ts` is server-only and inert unless all required configuration is present. Runtime supplies it only in Vercel production. It verifies the Brevo account identity before any contact operation and refuses any inbound list ID other than 20.

After the existing Resend enquiry notification succeeds, the adapter looks up the normalized email. A new business-enquiry record is created once in list 20, with email/SMS marketing blocklisted, OPT_IN=false, IWS_MARKETING_CONSENT=false and response-only consent provenance. It never sends Brevo mail, enrols a marketing list, creates deals, force-merges contacts or changes an existing email address.

Existing personal or unclassified records require manual review. Suppressed/unsubscribed records are not resubscribed. Existing clients retain their identity, lifecycle, consent and list memberships; only last-enquiry provenance is updated. Enquiry-only records remain marketing-blocklisted. The full message continues to reach the team through the existing notification, rather than being copied into contact attributes.

Concurrent identical retries share one notification and CRM handoff per process. Resend receives a stable provider idempotency key and deterministic request body for protection across instances inside the provider's retention window. Brevo's unique email identity and duplicate-conflict reconciliation prevent duplicate contact creation. This is not an exactly-once guarantee outside provider retention or an automatic durable CRM retry queue.

CRM failure does not turn a successfully delivered enquiry into a failed website response. Sanitized CRM outcomes are logged; the enquiry notification is the recovery source for manual reconciliation. Preview deployments never sync CRM. Gmail outreach automation is untouched.

## Production connection still required

| Vercel variable | State |
| --- | --- |
| BREVO_ENQUIRY_LIST_ID | Set to 20 for production |
| BREVO_ENQUIRY_SYNC_ENABLED | Set to false for production |
| BREVO_API_KEY | Not provisioned |

An owner must provision the website credential directly into a sensitive Vercel variable, never into chat, source control or a client-exposed variable. Creating a new credential grants persistent access and requires the owner's approval. Enable the sync flag and redeploy only after provisioning, then submit one labelled internal business enquiry, verify the contact remains marketing-blocklisted, and retry it to confirm no duplicate record or notification. Live website-to-Brevo capture is **not yet verified**.

Live marketing automation activation requires separate approval. Before activation, verify consent evidence for every eligible record, review suppression/exit settings and confirm the onboarding recipients have an agreed engagement. Enquiries alone are not marketing consent. Contacts captured with ENQUIRY_ONLY must never be mass-unblocklisted for nurturing.

## Verification

- Unit/integration suite: 114 passed, 0 failed; two pre-existing PostgreSQL tests skipped without their database fixture.
- Astro type check, ESLint, production build and built-page QA passed. Build QA covered 60 HTML pages and 59 sitemap routes.
- Four internal Brevo email tests received, authenticated and rendered correctly in Gmail.
- All three Brevo workflows saved inactive; inbound steps validated without warnings. Nurture's once-only re-entry warning is intentional.
- Full local browser regression suite blocked: expected Playwright Chromium absent, vendor download refused by the environment, and the system Chromium launcher points to a missing binary. Do not report that suite as passed.
- Production deployment and Cloud Browser smoke-check results are recorded in the delivered completion report.

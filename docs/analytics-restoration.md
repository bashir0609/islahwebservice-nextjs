# Website analytics restoration

This repair uses the existing `master` branch and existing production Vercel project. It restores the already-published `GTM-PV46P5L` container without publishing any staged GTM configuration.

## Visitor choice

The shared site and editorial layouts render the same optional analytics control. Google Tag Manager loads once after an affirmative analytics choice, on the two production hostnames only, and only in an indexable production build. Unknown, rejected, expired and browser privacy-control choices leave analytics disabled. Preferences expire after 180 days. Withdrawing a previous grant sets the Google Analytics opt-out flags before updating consent and clears common Google Analytics cookies. The current form and its entries are preserved. Cross-tab preference changes apply without reloading other open tabs. New page loads remain free of GTM while consent is denied. Enquiries work regardless of the analytics choice.

The basic consent defaults deny analytics and advertising storage before any GTM request. Granting optional analytics enables analytics storage; advertising storage, advertising user data and advertising personalisation remain denied. No unconditional noscript tracking iframe is inserted, because it would load the container without the visitor's analytics choice.

## Successful enquiries

EnquiryForm emits an event only after a validated delivered or stored server response. A local mock, failed or malformed response never counts. A transient in-page set prevents duplicate analytics events for a retried idempotency key; the key itself is never sent to the data layer. Tracking failures cannot change an enquiry result.

| Enquiry kind | Published GTM custom event |
| --- | --- |
| contact, campaign, setup, management | contact_form_submitted |
| research | sample_request_submitted |
| consultation | consultation_form_submitted |

The data layer receives only `event`, `form_type`, an allowlisted `source_page` and `submission_status` (`stored` or `delivered`). Form names, addresses, business details, message text and retry identifiers are excluded. Stored means accepted for review, not delivered email, booked meeting or a paying customer.

These event names match the live version 21 trigger inspected during the dashboard audit. Its GA4 event tag targets `G-8LYMMW6FCY`. The three contact-click tags, matching triggers and Click URL variable remain staged in the dedicated conversion workspace until the owner approves publication. This website repair does not create or archive a GTM workspace, create a GTM version, publish a GTM version or delete any Google resource.

## Verification

Run lint, Astro check, the unit/contract suite, a production build and `qa:build`. CI now runs the existing full site audit on pushes to `master`, including its browser and accessibility checks. Database integration cases that require a disposable PostgreSQL service are separate from analytics and may be skipped locally when that service is absent.

Use fictional details only for local mock form tests. Do not submit a live enquiry solely to test analytics without explicit authorization to send that enquiry. Verify the production consent UI and loader independently, then inspect GA4 real-time reporting. No claim of received conversions should be made until an actual eligible event is observed.

Reference: https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic

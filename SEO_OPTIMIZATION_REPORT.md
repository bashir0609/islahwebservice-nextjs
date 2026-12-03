# SEO optimization and QA report

## Executive summary

Local work on master, 2026-12-03. No commits, pushes, deployments, indexing requests, paid services, real email submissions or marketing campaigns. Existing uncommitted frontend, Turnstile and enquiry work was retained; runtime CAPTCHA enforcement was strengthened with tests. No new database infrastructure.

**Release decision: HOLD.** Content, schema and automated QA improvements pass locally, but mobile performance targets are not met and the generated build deliberately remains noindex,nofollow. Neither configuration nor production behavior should be silently changed to obtain a passing report.

## Completed improvements

- Reviewed all 18 published articles and edited authoritative Markdown, preserving publication dates, publication flags and URLs. Five unpublished drafts remain excluded.
- Revised all 15 case studies with project-specific scope, deliverables, limitations, practical acceptance checklists and contextual links. Removed unsupported 1,100-company/1,240-contact totals and turnaround claims. Scope documentation is not independent verification of commercial results.
- Differentiated introductory lead generation, programme management, net-new list building, enrichment, pre-send QA and sales queue workflows. Removed fictional examples and unsupported performance guarantees.
- Reconciled live blog metadata overrides with source content. Reading times calculated from rendered article text at 200 words/minute, rounded up.
- Corrected author index to list the one article actually attributed to Bashir rather than all organizational articles.
- Added consistent BlogPosting versus Article/CaseStudy typing, editorial breadcrumbs and missing-record schema guards. Honored record noIndex.
- Removed portfolio-index migration language and blanket verified claims. Included real estate in industry-index metadata.
- Qualified infrastructure, warmup, monitoring and suppression claims to agreed operational scope.
- Added isolated security regressions and prevented browser QA from delivering real enquiries.
- CAPTCHA now applies whenever runtime enables actual email delivery, including preview/development with delivery credentials; missing configuration fails closed. Credential-free mock mode is retained.
- Added repeatable production Lighthouse profiling and responsive visual-comparison tools. Rejected and removed a CSS experiment that failed visual validation.

## Individual editorial improvements

### Blogs (all 18 published)

| Slug | Scope/improvement |
|---|---|
| b2b-lead-scoring-guide | Explainable fit/context/engagement; exclusions before ranking |
| email-verification-guide | Status interpretation and exceptions, not deliverability guarantees |
| contact-enrichment-guide | Identity matching, employer changes and reviewable CRM updates |
| complete-guide-to-b2b-lead-generation | Programme ownership and approval gates |
| sales-prospecting-playbook | Queue ownership, evidence and disposition feedback |
| how-to-build-b2b-prospect-lists | Net-new entity definitions, sources and sample acceptance |
| how-to-build-a-clean-b2b-lead-list-for-cold-email | Release checks, suppression, duplicates and import QA |
| what-is-b2b-data-enrichment-complete-guide-for-sales-teams | Account/person enrichment and governance; fictional table removed |
| cold-email-for-b2b-lead-generation | Approved copy, stop rules, sender policies and reply ownership |
| linkedin-outreach-for-b2b-sales | Manual conversations and platform boundaries |
| msp-lead-generation-guide | Territory/sites/IT context; unsupported examples removed |
| how-to-extract-verified-leads-from-google-maps-ethically | Source permissions and branch/entity verification |
| what-is-b2b-lead-generation-a-2026-guide-for-growth-teams | Definitions/channel selection distinct from implementation |
| how-to-research-recently-funded-companies | Funding evidence does not establish budgets |
| how-to-research-companies-by-technology-stack | Detection uncertainty and recency |
| how-to-find-decision-makers-in-b2b-companies | Titles versus authority; inferred versus verified emails |
| recruitment-lead-generation-guide | Hiring versus agency demand; repost/no-agency checks |
| saas-prospecting-guide | Funding versus ARR; headcount versus budgets |

### Case studies (all 15)

| Slug | Individual improvement |
|---|---|
| b2b-lead-generation-manufacturing-software | Facilities versus parents; refresh versus delivery turnaround |
| b2b-prospect-research-fintech-software | Funding dates/stages versus purchasing intent |
| cloud-migration-tech-stack-research | Public stack evidence versus confirmed deployment |
| cold-email-ready-list-cybersecurity-msp | List preparation versus infrastructure/campaign performance |
| contact-enrichment-uk-consultancy | Existing accounts versus net-new discovery |
| crm-ready-prospect-database-staffing | Unsupported count/turnaround removed; Salesforce scope retained |
| decision-maker-research-software-reseller | Role mapping versus purchasing authority |
| healthcare-it-decision-maker-research | Business IT/privacy contacts, not patient data/compliance assessment |
| msp-prospect-database-us-it-provider | Unsupported count removed; documented size criterion retained |
| professional-services-contact-enrichment | Departure flags do not authorize erasing CRM history |
| property-management-prospect-list | Owners/operators/managers and portfolio uncertainty |
| recruitment-decision-maker-list | Talent/hiring/procurement role distinctions |
| saas-existing-database-enrichment | Source history, identifiers and suppression preservation |
| saas-lead-generation-uk-analytics-platform | Technographic context versus demand; geography distinctions |
| verified-contact-list-australian-saas | Australia/NZ scope without unsupported coverage/bounce claims |

All 26 static routes have source-review entries in docs/static-seo-audit.md, together with remaining factual/legal questions and eight explicitly unverified backlink candidates. No outreach or placement purchases. Checklists are original editorial resources, not numerical research findings. No claim of new quantitative original research.

## Technical SEO / structured data

Build QA passed: 60 HTML pages; 59 sitemap routes; 18 published blogs; 5 excluded drafts; 20 reviewed redirects; 113 migration entries compared. Unique metadata, self-canonicals, internal links and JSON-LD parsing passed. Rendered assertions verified types and breadcrumbs on all 33 editorial pages, author mappings and reading times across 18 articles. Source review covers static pages, not individual manual browser certification of all 59 pages.

Pricing is included in automated route checks. Search Console indexation and obsolete sitemap submissions were not changed. Contextual links do not establish that a page is indexed. Publication dates were preserved rather than advanced solely for this task. Historical date accuracy still depends on source records.

## Performance: measured results and limitations

Lighthouse 13.7.0, Chrome 158, gzip-served local production homepage, three fresh browsers per device per batch, device-specific simulated throttling. These are not Astro development-server performance scores. Timing values are milliseconds.

| Batch | Device | Performance | TBT | LCP | CLS |
|---|---|---:|---:|---:|---:|
| Initial local baseline | Mobile | 69 | 2642 | 766 | 0 |
| Initial local baseline | Desktop | 70 | 840 | 567 | 0 |
| Rejected containment candidate | Mobile | 69 | 3267 | 774 | 0 |
| Rejected containment candidate | Desktop | 93 | 192 | 417 | 0 |
| Restored baseline | Mobile | 79 | 791 | 1315 | 0 |
| Restored baseline | Desktop | 69 | 849 | 558 | 0 |
| Final content build | Mobile | 69 | 2029 | 785 | 0 |
| Final content build | Desktop | 97 | 99 | 598 | 0 |

Final mobile runs: scores 66/77/69; TBT 4781/905/2029. Desktop scores 76/97/97; TBT 429/32/99. All retained. Final mobile accessibility 95; desktop 100.

**No causal TBT or layout improvement established.** Identical baseline/restored homepage hashes produced different timings. Final content changed the homepage hash, and the machine was heavily loaded: 48.7% CPU during a settling interval, about 1.16 GiB free of 7.92 GiB RAM, benchmark indices 349–561. An exploratory run reported critical memory pressure. Differences must not be sold as optimization gains or compared directly with the supplied production 75/99 baseline.

Trace evidence: baseline desktop recorded 546 ms layout over 812 objects versus about 12 ms script evaluation. Final median raw Layout durations were 605 ms mobile / 588 ms desktop; longest events 285/588 ms. Lighthouse Style & Layout audit: 2546/626 ms. Raw trace durations and simulated TBT are different measurements.

A rendering-deferral experiment was rejected after a stat-panel visual comparison failed at 768px. Existing CSS was restored. No speculative JS removal or visual redesign retained. Mobile >=90/TBT<200 targets remain unmet; desktop median and LCP/CLS targets pass this batch only.

Artifacts under Windows Temp: islah-perf-baseline-20261203-c, islah-perf-candidate-20261203, islah-perf-restored-20261203, islah-perf-final-content-20261203 and islah-visual-*20261203. Scripts clean up browsers and bounded servers.

## Accessibility and browser QA

50/50 route-viewport checks passed: ten routes at each of 320, 375, 768, 1024 and 1440px, checking status, H1 count and overflow. Mobile menu, FAQ and reduced motion assertions passed. Zero browser exceptions. Axe found zero WCAG A/AA violations on homepage, request-sample, pricing and cold-email-marketing at 375px.

Important scope: qa:browser uses the local development server. Production-built responsive comparisons were separately performed by performance-visual; these are not a production-backend browser test.

Lighthouse mobile touch-target finding remains: portfolio link in credibility grid measured about 129x17px, with final CTA implicated in spacing. Existing mobile content-visibility makes rendered layout verification necessary before a blind padding fix. Thus accessibility 100 on mobile is not achieved. Real Turnstile interaction was replaced by a UI double during automated form QA.

## Regression and security results

| Command | Outcome |
|---|---|
| npm run check | PASS: 76 files, 0 errors, 0 warnings; 5 deprecation hints |
| npm run lint | PASS |
| npm test | PASS: 131 passed, 0 failed, 2 skipped (133 total) |
| npm run build | PASS |
| npm run qa:build | PASS |
| npm run qa:browser | PASS |

Both skips are PostgreSQL integration tests gated by unset LOCAL_TEST_DATABASE_URL: transactional outbox/claims/fencing/recovery and migration permissions/RLS. No database was activated to remove skips.

Security tests cover mandatory CAPTCHA, hostname/action/network failures/replay, missing secrets, all enquiry aliases, honeypot, consent, spam screening, sender/global limits and duplicate submissions. Provider traffic uses injected mocks. Browser QA intercepted exactly one mock enquiry, blocked other mutations and external HTTP, and disabled service workers. No email sent. Consent withdrawal, conversion deduplication, PII exclusion and mock-conversion suppression passed unit tests. Real successful provider delivery and live GTM ingestion remain unverified, intentionally.

Direct-delivery limits/deduplication remain process-local, not guaranteed across serverless instances. No cross-instance guarantee added. Existing Turnstile and backend changes preserved and extended, not replaced. Starting dirty-file inventory recorded; no reset/checkout/restore or bulk reversion performed.

## Modified files and preserved work

Task modifications: all 18 published content/blog/<slug>.md and all 15 content/portfolio/<slug>.md listed in the tables above; scripts/browser-check.mjs; scripts/performance-profile.mjs; scripts/performance-visual.mjs; src/content/Detail.astro; src/content/EditorialLayout.astro; src/content/live-blog-metadata.mjs; generated src/content/offline-records.mjs and offline-portfolio-records.mjs; src/data/page-details.ts; src/pages/[slug].astro; src/pages/authors/bashir-ahmed.astro; src/server/runtime.ts; tests/brevo-enquiries.test.ts; tests/enquiry-security.test.ts; docs/static-seo-audit.md; this report.

Pre-existing dirty work retained: astro.config.mjs; src/components/EnquiryForm.tsx, SiteFooter.astro, SiteHeader.astro; src/pages/index.astro; src/server/enquiries.ts; src/styles/global.css; public/Islah-logo-180.png and Islah-logo-90.png; src/components/Turnstile.tsx; src/server/turnstile.ts; tests/turnstile-endpoints.test.ts and turnstile.test.ts. Editorial templates, author page, generated records and runtime already had changes on entry and received additive task changes. Generated snapshots rebuilt from authoritative sources.

## Remaining limitations and release gates

1. Mobile performance target failed. Repeat controlled traces on an idle machine with sufficient memory before choosing further rendering changes. No trustworthy performance gain demonstrated.
2. Build is noindex,nofollow. Confirm intended production environment/indexing gate before release; do not submit indexing requests automatically.
3. Resolve/verify mobile touch-target finding against production output.
4. Two real-database tests intentionally skipped; distributed protection and real provider integrations are not certified.
5. Owner/legal review remains for privacy/retention/Turnstile disclosure and documented response-time promises. Some shared commercial wording merits further factual review; see static audit.
6. Backlink candidates need eligibility/policy validation; no external placement verified.
7. No live deployment verification, real-email test or Google indexation confirmation performed.

The repository contains meaningful implemented and tested improvements, but the overall optimization request is **partially complete**, not production-release approved. Stop before commit/push/deploy as requested.

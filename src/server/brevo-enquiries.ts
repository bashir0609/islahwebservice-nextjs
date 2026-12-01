import { z } from 'zod';
import { enquirySchema, kinds, type EnquiryInput, type EnquiryKind } from './enquiries';

export interface BrevoEnquiry { kind: EnquiryKind; enquiry: EnquiryInput; idempotencyKey: string }
export type BrevoSyncOutcome = 'created' | 'updated' | 'duplicate' | 'suppressed' | 'review_required' | 'unavailable';
const contactSchema = z.object({
  id: z.number().int().positive(), email: z.email(), emailBlacklisted: z.boolean(),
  listUnsubscribed: z.array(z.number()).nullable().optional(),
  attributes: z.record(z.string(), z.unknown()),
});

/** Operational CRM capture only. This adapter never sends mail or enrols marketing. */
export function createBrevoEnquirySync(
  env: Readonly<Record<string, string | undefined>>,
  dependencies: { fetch?: typeof fetch; now?: () => Date } = {},
): ((input: BrevoEnquiry) => Promise<BrevoSyncOutcome>) | undefined {
  // The production list belongs to the verified Islah account; arbitrary list IDs are refused.
  if (env.BREVO_ENQUIRY_SYNC_ENABLED !== 'true' || !env.BREVO_API_KEY?.trim() || env.BREVO_ENQUIRY_LIST_ID !== '20') return undefined;
  const transport = dependencies.fetch ?? globalThis.fetch;
  const now = dependencies.now ?? (() => new Date());
  return async (input) => {
    if (!z.enum(kinds).safeParse(input.kind).success || !z.uuid().safeParse(input.idempotencyKey).success) return 'unavailable';
    const parsed = enquirySchema.safeParse(input.enquiry);
    if (!parsed.success || !parsed.data.source_page) return 'unavailable';
    const enquiry = parsed.data;
    const email = enquiry.email.toLowerCase();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const call = (path: string, method = 'GET', body?: object) => transport(`https://api.brevo.com/v3${path}`, {
      method, headers: { 'api-key': env.BREVO_API_KEY!, 'Content-Type': 'application/json', Accept: 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'error', cache: 'no-store', signal: controller.signal,
    });
    try {
      // Fail closed on credentials for another business, even when they are otherwise valid.
      const accountResponse = await call('/account');
      if (!accountResponse.ok) return 'unavailable';
      const account = await accountResponse.json();
      if (account.email?.toLowerCase() !== 'islahwebservice@gmail.com' || account.companyName !== 'Islah Web Service') return 'unavailable';
      const path = `/contacts/${encodeURIComponent(email)}`;
      const lookup = await call(path);
      const provenance = {
        IWS_LEAD_SOURCE: 'WEBSITE_ENQUIRY', IWS_SOURCE_PAGE: enquiry.source_page,
        IWS_SERVICE_INTEREST: input.kind, IWS_LAST_ENQUIRY_KEY: input.idempotencyKey.toLowerCase(),
      };
      const updateExisting = async (response: Response): Promise<BrevoSyncOutcome> => {
        const parsedContact = contactSchema.safeParse(await response.json());
        if (!parsedContact.success || parsedContact.data.email.toLowerCase() !== email) return 'unavailable';
        const contact = parsedContact.data;
        // Honour global and list suppression. Never overwrite identity, opt-in or lifecycle.
        // Newly captured enquiry-only contacts remain market-blocklisted and can update their enquiry provenance.
        const enquiryOnly = contact.attributes.IWS_CONTACT_TYPE === 'BUSINESS_ENQUIRY' && contact.attributes.IWS_SUPPRESSION_REASON === 'ENQUIRY_ONLY';
        if ((contact.emailBlacklisted && !enquiryOnly) || contact.listUnsubscribed?.length ||
            (contact.attributes.IWS_SUPPRESSION_REASON && !enquiryOnly)) return 'suppressed';
        if (!['BUSINESS_ENQUIRY', 'BUSINESS_PROSPECT', 'CLIENT'].includes(String(contact.attributes.IWS_CONTACT_TYPE))) return 'review_required';
        if (contact.attributes.IWS_LAST_ENQUIRY_KEY === provenance.IWS_LAST_ENQUIRY_KEY) return 'duplicate';
        const updated = await call(`/contacts/${contact.id}`, 'PUT', { attributes: provenance });
        return updated.status === 204 ? 'updated' : 'unavailable';
      };
      if (lookup.ok) return await updateExisting(lookup);
      if (lookup.status !== 404) return 'unavailable';
      const created = await call('/contacts', 'POST', {
        email, updateEnabled: false, forceMerge: false, emailBlacklisted: true, smsBlacklisted: true,
        listIds: [20], attributes: {
          ...provenance, FULLNAME: enquiry.name, FIRSTNAME: enquiry.name.split(/\s+/)[0],
          COMPANY: enquiry.company, WEBSITE: enquiry.website, IWS_CONTACT_TYPE: 'BUSINESS_ENQUIRY',
          IWS_LIFECYCLE_STAGE: 'NEW_ENQUIRY', IWS_MARKETING_CONSENT: false, OPT_IN: false,
          IWS_CONSENT_SOURCE: 'WEBSITE_ENQUIRY_RESPONSE_ONLY', IWS_CONSENT_AT: now().toISOString(),
          IWS_CONSENT_VERSION: 'enquiry-response-2026-12-02', IWS_SUPPRESSION_REASON: 'ENQUIRY_ONLY',
        },
      });
      if (created.status === 201) return 'created';
      // A unique email conflict can be a concurrent create. Reconcile; never force-merge records.
      if (created.status === 400) {
        const error = await created.json().catch(() => ({}));
        if (error.code === 'duplicate_parameter') {
          const raced = await call(path);
          return raced.ok ? await updateExisting(raced) : 'unavailable';
        }
      }
      return 'unavailable';
    } catch {
      return 'unavailable';
    } finally {
      clearTimeout(timer);
    }
  };
}

import {setGoogleAnalyticsCollection} from './collection';
import {CONSENT_KEY, createAnalyticsController, GTM_CONTAINER_ID, type AnalyticsController, type SubmissionEvidence} from './controller';

declare global {
  interface Window {
    dataLayer?: (Record<string, unknown> | IArguments)[];
    islahAnalytics?: AnalyticsController;
  }
}
function clearAnalyticsCookies() {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0].trim();
    if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name)) continue;
    for (const domain of ['', location.hostname, 'islahwebservice.com', '.islahwebservice.com']) {
      document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax; Secure' + (domain ? '; Domain=' + domain : '');
    }
  }
}
export function initializeAnalytics() {
  const root = document.querySelector<HTMLElement>('[data-analytics-consent]');
  if (!root || window.islahAnalytics) return;
  const banner = root.querySelector<HTMLElement>('[data-analytics-banner]')!;
  const status = root.querySelector<HTMLElement>('[data-analytics-status]')!;
  const settings = root.querySelector<HTMLButtonElement>('[data-analytics-settings]')!;
  const accept = root.querySelector<HTMLButtonElement>('[data-analytics-accept]')!;
  const reject = root.querySelector<HTMLButtonElement>('[data-analytics-reject]')!;
  const controller = createAnalyticsController({
    enabled:root.dataset.analyticsEnabled === 'true',
    hostname:location.hostname,
    privacyControl:(navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl === true,
    storage:{getItem:key=>localStorage.getItem(key), setItem:(key,value)=>localStorage.setItem(key,value)},
    command:function(operation, action, settings) {
      // Google's gtag queue consumes Arguments objects rather than event arrays.
      // eslint-disable-next-line prefer-rest-params
      if (operation && action && settings) (window.dataLayer ??= []).push(arguments);
    },
    setCollectionEnabled:enabled=>setGoogleAnalyticsCollection(window, enabled, Array.from(document.scripts).map(script=>script.src)),
    load:() => {
      if (document.querySelector('script[data-islah-gtm]')) return;
      (window.dataLayer ??= []).push({'gtm.start':Date.now(), event:'gtm.js'});
      const script = document.createElement('script');
      script.async = true;
      script.dataset.islahGtm = GTM_CONTAINER_ID;
      script.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_CONTAINER_ID;
      document.head.append(script);
    },
    push:event=>(window.dataLayer ??= []).push(event),
  });
  window.islahAnalytics = controller;
  if (!controller.enabled) return;
  settings.hidden = false;
  const update = () => {
    accept.disabled = controller.privacyControl;
    status.textContent = controller.privacyControl ? 'Optional analytics are off because of your browser privacy preference.' :
      controller.choice === 'granted' ? 'Optional analytics are on. You can turn them off here.' : 'Optional analytics are off.';
  };
  const show = () => {
    update(); banner.hidden = false;
    settings.setAttribute('aria-expanded', 'true');
    (controller.privacyControl ? reject : accept).focus();
  };
  const choose = (choice:'granted'|'denied') => {
    controller.choose(choice); update();
    banner.hidden = true;
    settings.setAttribute('aria-expanded', 'false');
    settings.focus();
    if (controller.choice === 'denied') {
      clearAnalyticsCookies();
      // Collection is disabled before the consent update; retain the current
      // page so an unfinished enquiry is never discarded by a preference change.
    }
  };
  window.addEventListener('storage', event=>{
    if (event.key !== CONSENT_KEY) return;
    controller.refresh(); update();
    if (controller.choice !== 'granted') clearAnalyticsCookies();
  });
  settings.addEventListener('click', show);
  accept.addEventListener('click', ()=>choose('granted'));
  reject.addEventListener('click', ()=>choose('denied'));
  update();
  // Keep initial focus on the page; this is a non-modal, optional choice.
  banner.hidden = controller.choice !== null;
  settings.setAttribute('aria-expanded', String(!banner.hidden));
}
export function trackEnquirySubmission(evidence: SubmissionEvidence) {
  if (typeof window === 'undefined') return false;
  // Analytics must never change the result of a valid enquiry.
  try { return window.islahAnalytics?.trackSubmission(evidence) ?? false; }
  catch { return false; }
}

import { getApiUrl } from './api';

export type ConsentPreference = 'all' | 'essential' | null;

const CONSENT_STORAGE_KEY = 'zenith_cookie_consent';

export function getCookieConsent(): ConsentPreference {
  try {
    const val = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'all' || val === 'essential') return val;
    return null;
  } catch {
    return null;
  }
}

export function setCookieConsent(value: 'all' | 'essential') {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, value);
    window.dispatchEvent(new CustomEvent('zenith:consent-updated', { detail: value }));
  } catch {}
}

export type AnalyticsEventName =
  | 'page_view'
  | 'cta_click'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'order_complete'
  | 'newsletter_subscribe';

export function trackEvent(eventName: AnalyticsEventName, label?: string, metadata?: Record<string, any>) {
  if (getCookieConsent() !== 'all') return;
  try {
    const payload = {
      event_name: eventName,
      page_path: typeof window !== 'undefined' ? window.location.pathname : '/',
      label,
      metadata,
    };
    fetch(getApiUrl('/api/analytics/event'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

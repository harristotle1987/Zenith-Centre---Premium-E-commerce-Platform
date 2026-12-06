import React, { useState, useEffect } from 'react';
import { Shield, X } from 'lucide-react';
import { getCookieConsent, setCookieConsent, ConsentPreference } from '../utils/analytics';

interface CookieBannerProps {
  onNavigatePrivacy: () => void;
}

export const CookieBanner: React.FC<CookieBannerProps> = ({ onNavigatePrivacy }) => {
  const [consent, setConsent] = useState<ConsentPreference>(() => getCookieConsent());
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const sync = () => setConsent(getCookieConsent());
    window.addEventListener('zenith:consent-updated', sync);
    return () => window.removeEventListener('zenith:consent-updated', sync);
  }, []);

  if (consent !== null) return null;

  const choose = (choice: 'all' | 'essential') => {
    setCookieConsent(choice);
    setConsent(choice);
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-50 bg-[#1a1a1a] text-white p-5 rounded-2xl shadow-2xl border border-white/15"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 text-[#f39c12]">
          <Shield size={18} />
          <h2 className="text-sm font-serif font-bold tracking-wide text-white">Privacy &amp; Cookie Settings</h2>
        </div>
        <button
          onClick={() => choose('essential')}
          aria-label="Use essential cookies only"
          className="text-gray-300 hover:text-white p-1"
        >
          <X size={16} />
        </button>
      </div>
      <p className="text-xs text-gray-200 leading-relaxed mb-3">
        We use essential storage for your shopping cart and sign-in session. With your permission, we also measure storefront visits to improve recommendations.{' '}
        <button
          type="button"
          onClick={onNavigatePrivacy}
          className="text-[#f39c12] underline font-semibold hover:text-white"
        >
          Read Privacy Policy
        </button>
      </p>

      {showDetails && (
        <div className="mb-3 p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-gray-200 space-y-1.5">
          <p><strong className="text-white">Essential (Always On):</strong> Cart persistence, currency selection, OAuth security state, and login token.</p>
          <p><strong className="text-white">Analytics (Optional):</strong> Anonymous page views and checkout conversion events.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose('all')}
          className="flex-1 min-w-[110px] py-2 px-3 rounded-lg bg-[#d35400] hover:bg-[#b34700] text-white text-xs font-bold transition-colors"
        >
          Accept All
        </button>
        <button
          type="button"
          onClick={() => choose('essential')}
          className="flex-1 min-w-[110px] py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => setShowDetails(v => !v)}
          className="py-2 px-2.5 text-xs text-gray-300 hover:text-white underline font-medium"
        >
          {showDetails ? 'Hide details' : 'Manage'}
        </button>
      </div>
    </aside>
  );
};

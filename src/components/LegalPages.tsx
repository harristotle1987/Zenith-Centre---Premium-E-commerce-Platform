import React from 'react';
import { ArrowLeft, ShieldCheck, FileText, ShoppingBag } from 'lucide-react';
import { Logo } from './Logo';

interface LegalPageProps {
  page: 'privacy' | 'terms';
  onBackToStore: () => void;
  onNavigate: (path: '/privacy' | '/terms') => void;
}

export const LegalPages: React.FC<LegalPageProps> = ({ page, onBackToStore, onNavigate }) => {
  const isPrivacy = page === 'privacy';

  return (
    <div className="min-h-screen bg-[#fdfbf7] text-[#1a1a1a] font-sans">
      <header className="border-b border-black/10 bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <button
            onClick={onBackToStore}
            className="flex items-center gap-2 text-sm font-bold text-[#1a1a1a] hover:text-[#d35400] transition-colors"
          >
            <ArrowLeft size={18} /> Back to Store
          </button>
          <div className="flex items-center gap-2">
            <Logo className="w-7 h-7" />
            <span className="font-serif font-bold tracking-widest uppercase text-sm">Zenith Centre</span>
          </div>
          <nav className="flex items-center gap-4 text-xs font-bold uppercase tracking-wider">
            <button
              onClick={() => onNavigate('/privacy')}
              className={`transition-colors ${isPrivacy ? 'text-[#d35400] underline' : 'text-gray-600 hover:text-[#1a1a1a]'}`}
            >
              Privacy
            </button>
            <button
              onClick={() => onNavigate('/terms')}
              className={`transition-colors ${!isPrivacy ? 'text-[#d35400] underline' : 'text-gray-600 hover:text-[#1a1a1a]'}`}
            >
              Terms
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="bg-white rounded-3xl border border-black/10 shadow-sm p-6 sm:p-10">
          <div className="flex items-center gap-3 text-[#d35400] mb-4">
            {isPrivacy ? <ShieldCheck size={24} /> : <FileText size={24} />}
            <span className="text-xs font-bold uppercase tracking-[0.2em]">Legal & Compliance</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#1a1a1a] mb-3">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
          </h1>
          <p className="text-xs text-gray-600 mb-8 pb-6 border-b border-black/10">
            Last updated: December 2026 · Effective across Zenith Centre storefront and ordering services.
          </p>

          {isPrivacy ? (
            <div className="space-y-6 text-sm sm:text-base text-gray-700 leading-relaxed">
              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">1. Information We Collect</h2>
                <p>
                  We collect only the details necessary to fulfill orders and maintain your account: your name, email address,
                  contact phone number, delivery address, and encrypted authentication credentials. When you sign in with Google,
                  we request only your basic OpenID identity and verified email address.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">2. How We Use & Protect Data</h2>
                <p>
                  Your order details are isolated strictly to your customer account and authorized store fulfillment staff.
                  Payments are processed over encrypted HTTPS connections and card details are handled directly by Paystack—never
                  stored on Zenith Centre servers.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">3. Cookies & Analytics Consent</h2>
                <p>
                  Essential storage (such as your active shopping cart and signed-in session token) is used solely to operate the
                  store. Optional storefront analytics events run only if you choose &ldquo;Accept All Cookies&rdquo; in our cookie notice.
                  You may clear or change your preference at any time in your browser settings.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">4. Your Rights & Contact</h2>
                <p>
                  You can update or delete profile details in your account dashboard, or request data assistance by emailing{' '}
                  <a href="mailto:privacy@zenithcentre.com" className="text-[#d35400] font-semibold underline">
                    privacy@zenithcentre.com
                  </a>.
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-6 text-sm sm:text-base text-gray-700 leading-relaxed">
              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">1. Acceptance of Terms</h2>
                <p>
                  By browsing Zenith Centre or placing an order for pickup, in-shop service, or delivery, you agree to comply with
                  these Terms of Service and applicable local commerce laws.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">2. Product Availability & Pricing</h2>
                <p>
                  All catalog prices, currency conversions, customization modifiers, and 5% service charges are calculated authoritatively
                  at checkout. Inventory updates in real time; if an item sells out before confirmation, we will contact you promptly to
                  offer a replacement or full refund.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">3. Orders, Fulfillment & Refunds</h2>
                <p>
                  Please provide accurate delivery coordinates and contact details when ordering. Card and bank-transfer orders are verified
                  prior to dispatch. Contact our team with your order number (e.g., <code>ZN-...</code>) for any order modification or refund request.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-serif font-bold text-[#1a1a1a] mb-2">4. Acceptable Use</h2>
                <p>
                  Automated scraping, fraudulent orders, spam submissions, or unauthorized attempts to access restricted store administration
                  endpoints are strictly prohibited.
                </p>
              </section>
            </div>
          )}

          <div className="mt-10 pt-8 border-t border-black/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-gray-600">Ready to explore today&apos;s freshly curated items?</p>
            <button
              onClick={onBackToStore}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#d35400] hover:bg-[#b34700] text-white font-bold text-sm transition-colors shadow-lg shadow-[#d35400]/20"
            >
              <ShoppingBag size={18} />
              Shop the Collection
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

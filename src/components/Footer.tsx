import React, { useState } from 'react';
import { Mail, Phone, MapPin, Instagram, Twitter, Facebook, ArrowRight } from 'lucide-react';
import { getApiUrl } from '../utils/api';
import { validateEmail } from '../utils/validation';
import { trackEvent } from '../utils/analytics';

interface FooterProps {
  user: any;
  onLinkClick: (link: string) => void;
}

export function Footer({ onLinkClick }: FooterProps) {
  const [email, setEmail] = useState('');
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (websiteTrap) return;

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setStatus('error');
      setErrorMsg(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    setStatus('loading');
    try {
      const res = await fetch(getApiUrl('/api/newsletter'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, website: websiteTrap }),
      });

      if (res.ok) {
        trackEvent('newsletter_subscribe', 'footer');
        setStatus('success');
        setEmail('');
        setTimeout(() => setStatus('idle'), 3000);
      } else {
        const data = await res.json().catch(() => ({}));
        setStatus('error');
        setErrorMsg(data.error || 'Subscription failed. Please try again.');
      }
    } catch {
      setStatus('error');
      setErrorMsg('Connection error. Please try again.');
    }
  };

  return (
    <footer className="bg-[#1a1a1a] text-white pt-20 pb-12 border-t border-white/10 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8 mb-16">
          
          {/* Brand & Description */}
          <div className="col-span-1 lg:col-span-1">
            <h3 className="text-2xl font-serif font-bold mb-6 tracking-tight text-white">Zenith Centre</h3>
            <p className="text-gray-300 text-sm leading-relaxed mb-8">
              Curating the finest selection of premium goods, from artisanal pantry essentials to exclusive lifestyle products. Elevate your everyday.
            </p>
            <div className="flex items-center gap-4">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Zenith Centre on Instagram"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-gray-200 hover:bg-[#d35400] hover:text-white transition-all duration-300"
              >
                <Instagram size={18} />
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Zenith Centre on X"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-gray-200 hover:bg-[#d35400] hover:text-white transition-all duration-300"
              >
                <Twitter size={18} />
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Zenith Centre on Facebook"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-gray-200 hover:bg-[#d35400] hover:text-white transition-all duration-300"
              >
                <Facebook size={18} />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-gray-300 mb-6">Explore</h4>
            <ul className="space-y-4">
              <li><button type="button" onClick={() => onLinkClick('our-story')} className="text-gray-300 hover:text-[#f39c12] text-sm transition-colors">Our Story</button></li>
              <li><button type="button" onClick={() => onLinkClick('departments')} className="text-gray-300 hover:text-[#f39c12] text-sm transition-colors">Departments</button></li>
              <li><button type="button" onClick={() => onLinkClick('member-vault')} className="text-gray-300 hover:text-[#f39c12] text-sm transition-colors">Member Vault</button></li>
              <li><button type="button" onClick={() => onLinkClick('journal')} className="text-gray-300 hover:text-[#f39c12] text-sm transition-colors">Journal</button></li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-gray-300 mb-6">Contact</h4>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <MapPin size={18} className="text-[#f39c12] mt-0.5 flex-shrink-0" />
                <span className="text-gray-300 text-sm leading-relaxed">
                  123 Zenith Avenue<br />
                  Metropolis, NY 10001
                </span>
              </li>
              <li className="flex items-center gap-3">
                <Phone size={18} className="text-[#f39c12] flex-shrink-0" />
                <a href="tel:+15551234567" className="text-gray-300 hover:text-white text-sm">+1 (555) 123-4567</a>
              </li>
              <li className="flex items-center gap-3">
                <Mail size={18} className="text-[#f39c12] flex-shrink-0" />
                <a href="mailto:hello@zenithcentre.com" className="text-gray-300 hover:text-white text-sm">hello@zenithcentre.com</a>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="col-span-1 md:col-span-2 lg:col-span-1">
            <h4 className="text-xs font-bold uppercase tracking-widest text-gray-300 mb-6">Newsletter</h4>
            <p className="text-gray-300 text-sm mb-4">
              Subscribe to receive updates, access to exclusive deals, and more.
            </p>
            <form onSubmit={handleSubscribe} className="relative">
              <input
                type="text"
                name="website"
                value={websiteTrap}
                onChange={(e) => setWebsiteTrap(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <input
                type="email"
                aria-label="Newsletter email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder:text-gray-300 focus:outline-none focus:border-[#f39c12] transition-colors pr-12"
                required
              />
              <button 
                type="submit"
                disabled={status === 'loading'}
                aria-label="Subscribe to newsletter"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-[#d35400] rounded-lg flex items-center justify-center text-white hover:bg-[#b34700] transition-colors disabled:opacity-50"
                title="Subscribe"
              >
                <ArrowRight size={16} />
              </button>
            </form>
            {status === 'success' && (
              <p className="text-[#f39c12] text-xs mt-3 font-medium animate-in fade-in">
                Thank you for subscribing!
              </p>
            )}
            {status === 'error' && (
              <p className="text-red-400 text-xs mt-3 font-medium animate-in fade-in">
                {errorMsg || 'An error occurred. Please try again.'}
              </p>
            )}
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-gray-300 text-xs tracking-widest uppercase">
            &copy; {new Date().getFullYear()} Zenith Centre. All rights reserved.
          </p>
          
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onLinkClick('privacy')} className="text-gray-300 hover:text-white text-xs tracking-widest uppercase transition-colors">Privacy Policy</button>
            <button type="button" onClick={() => onLinkClick('terms')} className="text-gray-300 hover:text-white text-xs tracking-widest uppercase transition-colors">Terms of Service</button>
          </div>
        </div>
      </div>
      
      {/* Decorative Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[50%] rounded-full bg-[#d35400]/5 blur-[120px]"></div>
        <div className="absolute -bottom-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-[#d35400]/5 blur-[120px]"></div>
      </div>
    </footer>
  );
}


import React from 'react';
import { Compass, ShoppingBag } from 'lucide-react';
import { Logo } from './Logo';

interface NotFoundProps {
  onGoHome: () => void;
}

export const NotFound: React.FC<NotFoundProps> = ({ onGoHome }) => {
  return (
    <div className="min-h-screen bg-[#fdfbf7] text-[#1a1a1a] flex flex-col items-center justify-center px-6 py-16 text-center font-sans">
      <div className="max-w-md w-full bg-white p-8 sm:p-10 rounded-3xl border border-black/10 shadow-sm">
        <div className="flex justify-center mb-6">
          <Logo className="w-12 h-12" />
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d35400]/10 text-[#b34700] text-xs font-bold uppercase tracking-widest mb-4">
          <Compass size={14} /> 404 · Page Not Found
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#1a1a1a] mb-3">
          Off the Beaten Pantry
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed mb-8">
          We couldn&apos;t find the page you requested. It may have moved or the link may be mistyped. Return to our storefront to browse fresh coffee, pastries, and curated goods.
        </p>
        <button
          onClick={onGoHome}
          className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-[#d35400] hover:bg-[#b34700] text-white font-bold text-sm transition-colors shadow-lg shadow-[#d35400]/20"
        >
          <ShoppingBag size={18} />
          Return to Storefront
        </button>
      </div>
    </div>
  );
};

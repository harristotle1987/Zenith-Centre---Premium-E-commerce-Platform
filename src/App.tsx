import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import { Navbar } from './components/Navbar';
import { ProductCard } from './components/ProductCard';
import { MemberVault } from './components/MemberVault';
import { Product } from './constants/products';
import { Auth } from './components/Auth';
import { Cart } from './components/Cart';
import { Footer } from './components/Footer';
import { InfoModal } from './components/InfoModal';
import { ProductModal } from './components/ProductModal';
import { FilterDropdown } from './components/FilterDropdown';
import { LegalPages } from './components/LegalPages';
import { CookieBanner } from './components/CookieBanner';
import { NotFound } from './components/NotFound';
import { getApiUrl } from './utils/api';
import { Currency } from './utils/currency';
import { setPageMeta } from './utils/seo';
import { trackEvent } from './utils/analytics';
import { Toaster, toast } from 'sonner';
import { CurrencyToggle } from './components/CurrencyToggle';

const AdminDashboard = lazy(() =>
  import('./AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const Profile = lazy(() =>
  import('./components/Profile').then((m) => ({ default: m.Profile }))
);

const KNOWN_PATHS = new Set(['/', '/index.html', '/privacy', '/terms', '/admin', '/profile']);

export default function App() {
  const [pathname, setPathname] = useState<string>(() => {
    if (typeof window === 'undefined') return '/';
    const p = window.location.pathname || '/';
    return p === '/index.html' ? '/' : p;
  });

  const navigate = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname || '/';
      setPathname(p === '/index.html' ? '/' : p);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [activeDepartment, setActiveDepartment] = useState('All');
  const [itemsToShow, setItemsToShow] = useState(100);
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [isAdminView, setIsAdminView] = useState(() => {
    return localStorage.getItem('isAdminView') === 'true' || (typeof window !== 'undefined' && window.location.pathname === '/admin');
  });
  const [infoModal, setInfoModal] = useState<{ type: string; title: string; content: React.ReactNode } | null>(null);
  const [profileTab, setProfileTab] = useState<'info' | 'orders' | 'admin' | null>(() => {
    return localStorage.getItem('profileTab') as 'info' | 'orders' | 'admin' | null;
  });

  useEffect(() => {
    localStorage.setItem('isAdminView', isAdminView.toString());
  }, [isAdminView]);

  useEffect(() => {
    if (profileTab) {
      localStorage.setItem('profileTab', profileTab);
    } else {
      localStorage.removeItem('profileTab');
    }
  }, [profileTab]);
  const [currency, setCurrency] = useState<Currency>((localStorage.getItem('currency') as Currency) || 'NGN');
  
  // Auth State
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  // Cart State
  const [cartItems, setCartItems] = useState<any[]>(() => {
    const savedCart = localStorage.getItem('cartItems');
    if (!savedCart) return [];
    try {
      const items = JSON.parse(savedCart);
      return items.map((item: any) => {
        if (!item.cartItemId) {
          const customizationString = JSON.stringify(item.customizations || {});
          return { ...item, cartItemId: `${item.id}-${customizationString}` };
        }
        return item;
      });
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('cartItems', JSON.stringify(cartItems));
  }, [cartItems]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Sync unique page title, meta description, canonical URL, and consented page_view analytics
  useEffect(() => {
    if (pathname === '/privacy') {
      setPageMeta(
        'Privacy Policy | Zenith Centre',
        'Learn how Zenith Centre protects your personal data, order privacy, and cookie preferences.',
        '/privacy'
      );
    } else if (pathname === '/terms') {
      setPageMeta(
        'Terms of Service | Zenith Centre',
        'Review Zenith Centre terms of service covering ordering, availability, payments, and store policies.',
        '/terms'
      );
    } else if (!KNOWN_PATHS.has(pathname)) {
      setPageMeta(
        'Page Not Found (404) | Zenith Centre',
        'The page you requested could not be found. Explore Zenith Centre signature coffee, teas, and pantry goods.',
        pathname
      );
    } else if (isAdminView) {
      setPageMeta(
        'Admin Console | Zenith Centre',
        'Zenith Centre store management, POS terminal, inventory control, and monitoring alerts.',
        '/admin'
      );
    } else if (profileTab) {
      setPageMeta(
        'My Account & Orders | Zenith Centre',
        'Manage your Zenith Centre profile details and track real-time order delivery status.',
        '/profile'
      );
    } else if (selectedProduct) {
      setPageMeta(
        `${selectedProduct.name} | Zenith Centre`,
        selectedProduct.description || `Order ${selectedProduct.name} from Zenith Centre (${selectedProduct.department || 'Storefront'}).`,
        '/'
      );
    } else {
      const deptSuffix = activeDepartment !== 'All' ? ` – ${activeDepartment}` : '';
      setPageMeta(
        `Zenith Centre${deptSuffix} | Artisanal Pantry & Signature Goods`,
        'Shop Zenith Centre for signature coffee, artisanal teas, gourmet pastries, and curated pantry essentials with seamless delivery and pickup.',
        '/'
      );
    }
    trackEvent('page_view');
  }, [pathname, isAdminView, profileTab, selectedProduct, activeDepartment]);

  const handleLogin = (userData: any, userToken: string) => {
    setUser(userData);
    setToken(userToken);
    localStorage.setItem('token', userToken);
    setShowAuth(false);
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    setIsAdminView(false);
    setProfileTab(null);
    setCartItems([]);
    localStorage.removeItem('cartItems');
    localStorage.removeItem('isAdminView');
    localStorage.removeItem('profileTab');
    localStorage.removeItem('adminActiveTab');
    localStorage.removeItem('profileActiveTab');
  };

  const handleCurrencyChange = (newCurrency: Currency) => {
    setCurrency(newCurrency);
    localStorage.setItem('currency', newCurrency);
  };

  const addToCart = (product: Product, quantity: number = 1, customizations: any = {}) => {
    trackEvent('add_to_cart', product.name, { productId: product.id, quantity });
    setCartItems(prev => {
      const customizationString = JSON.stringify(customizations);
      const cartItemId = `${product.id}-${customizationString}`;
      
      let adjustedPrice = Number(product.price);
      if (product.optionPriceModifiers) {
        Object.entries(customizations).forEach(([key, value]) => {
          const modifier = product.optionPriceModifiers?.[key]?.[value as string];
          if (modifier) {
            adjustedPrice += modifier;
          }
        });
      }
      
      const existing = prev.find(item => item.cartItemId === cartItemId);
      if (existing) {
        toast.success(`Updated ${product.name} in cart`);
        return prev.map(item => item.cartItemId === cartItemId ? { ...item, quantity: item.quantity + quantity } : item);
      }
      toast.success(`Added ${product.name} to cart`);
      return [...prev, { ...product, cartItemId, quantity, customizations, price: adjustedPrice }];
    });
  };

  const updateCartQuantity = (cartItemId: string, delta: number) => {
    setCartItems(prev => prev.map(item => {
      if (item.cartItemId === cartItemId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const removeFromCart = (cartItemId: string) => {
    setCartItems(prev => prev.filter(item => item.cartItemId !== cartItemId));
  };

  const clearCart = () => {
    setCartItems([]);
    localStorage.removeItem('cartItems');
  };

  const fetchData = useCallback(async () => {
    try {
      const fetchWithLogging = async (url: string, options?: RequestInit) => {
        try {
          const res = await fetch(url, options);
          if (!res.ok) {
            const text = await res.text().catch(() => 'No body');
            console.error(`Fetch error for ${url}: ${res.status} ${res.statusText}`, text);
          }
          return res;
        } catch (err) {
          console.error(`Network error for ${url}:`, err);
          throw err;
        }
      };

      const [deptRes, prodRes, settingsRes] = await Promise.all([
        fetchWithLogging(getApiUrl('/api/departments')),
        fetchWithLogging(getApiUrl('/api/products')),
        fetchWithLogging(getApiUrl('/api/settings/public'))
      ]);
      
      if (!deptRes.ok) {
        throw new Error(`Departments fetch failed: ${deptRes.status}`);
      }
      if (!prodRes.ok) {
        throw new Error(`Products fetch failed: ${prodRes.status}`);
      }

      const depts = await deptRes.json();
      const prods = await prodRes.json();
      if (settingsRes.ok) {
        setSettings(await settingsRes.json());
      }

      setDepartments(depts);
      setProducts(prods);
    } catch (error: any) {
      console.error("Failed to fetch data", error);
      if (!error.message?.includes('MetaMask')) {
        console.warn(`Data fetch error: ${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      if (token && token !== 'undefined' && token !== 'null') {
        try {
          const res = await fetch(getApiUrl('/api/auth/me'), {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const userData = await res.json();
            setUser(userData);
          } else {
            handleLogout();
          }
        } catch (err) {
          console.error('Auth check failed', err);
          handleLogout();
        }
      } else if (token) {
        handleLogout();
      }
    };
    checkAuth();
  }, [token]);

  useEffect(() => {
    const handleToggleAdmin = (e: any) => {
      setIsAdminView(e.detail);
      if (e.detail) {
        navigate('/admin');
      } else {
        navigate('/');
      }
    };
    window.addEventListener('toggleAdminView', handleToggleAdmin);
    return () => window.removeEventListener('toggleAdminView', handleToggleAdmin);
  }, [navigate]);

  useEffect(() => {
    const socket = io(getApiUrl(''), { auth: { token } });

    socket.on('productAdded', (newProduct) => {
      setProducts(prev => [...prev, newProduct]);
    });

    socket.on('productUpdated', (updatedProduct) => {
      setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
    });

    socket.on('productDeleted', (deletedId) => {
      setProducts(prev => prev.filter(p => p.id !== deletedId));
    });

    socket.on('settingsUpdated', (newSettings) => {
      setSettings(newSettings);
    });

    return () => {
      socket.disconnect();
    };
  }, [token]);

  const [showAnnouncement, setShowAnnouncement] = useState(false);

  useEffect(() => {
    if (settings.announcementEnabled === 'true' && settings.announcementText && !sessionStorage.getItem('announcementDismissed')) {
      const timer = setTimeout(() => setShowAnnouncement(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [settings.announcementEnabled, settings.announcementText]);

  const dismissAnnouncement = () => {
    setShowAnnouncement(false);
    sessionStorage.setItem('announcementDismissed', 'true');
  };

  useEffect(() => {
    if (settings.cartReminderEnabled === 'true' && cartItems.length > 0 && !isCartOpen && !isAdminView) {
      let timers: number[] = [5];
      if (settings.cartReminderTimers) {
        try {
          timers = JSON.parse(settings.cartReminderTimers);
        } catch (e) {}
      } else if (settings.cartReminderTimer) {
        timers = [Number(settings.cartReminderTimer)];
      }

      const timeouts = timers.map(minutes => {
        return setTimeout(() => {
          toast('Still shopping? Your items are waiting in your cart!', {
            duration: 8000,
            position: 'bottom-right',
            action: {
              label: 'View Cart',
              onClick: () => setIsCartOpen(true)
            }
          });
        }, minutes * 60 * 1000);
      });
      
      return () => {
        timeouts.forEach(timeout => clearTimeout(timeout));
      };
    }
  }, [cartItems, settings.cartReminderTimers, settings.cartReminderTimer, settings.cartReminderEnabled, isCartOpen, isAdminView]);

  useEffect(() => {
    if (!isAdminView) {
      fetchData();
    }
  }, [isAdminView, fetchData]);

  useEffect(() => {
    if (!searchQuery.trim()) return;
    
    const timer = setTimeout(async () => {
      try {
        await fetch(getApiUrl('/api/log-search'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ query: searchQuery })
        });
      } catch (err) {
        console.error('Failed to log search', err);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [searchQuery, token]);

  const filteredProducts = products.filter(p => {
    const matchesDept = activeDepartment === 'All' || p.department === activeDepartment;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDept && matchesSearch;
  });

  const handleFooterLink = (link: string) => {
    switch (link) {
      case 'our-story':
        setInfoModal({
          type: 'our-story',
          title: 'Our Story',
          content: (
            <div className="space-y-6">
              <p className="text-lg font-serif italic text-[#d35400]">Founded on the principles of quality, integrity, and community.</p>
              <p>Zenith Centre began as a small artisanal pantry in the heart of the city. Our mission has always been simple: to curate the world&apos;s finest goods and make them accessible to those who appreciate the art of living well.</p>
              <p>Every product in our collection is hand-selected for its exceptional quality, sustainable sourcing, and unique character. We believe that the items we surround ourselves with should tell a story and inspire our daily rituals.</p>
              <p>Today, Zenith Centre stands as a beacon for quality, serving a global community of discerning individuals who seek more than just products—they seek experiences.</p>
            </div>
          )
        });
        break;
      case 'journal':
        setInfoModal({
          type: 'journal',
          title: 'The Zenith Journal',
          content: (
            <div className="space-y-8">
              <div className="border-b border-black/5 pb-6">
                <span className="text-[10px] font-bold text-[#d35400] uppercase tracking-[0.2em] mb-2 block">Spring 2026</span>
                <h4 className="text-xl font-serif font-bold mb-3">The Art of the Morning Ritual</h4>
                <p className="text-sm text-gray-600">Exploring the meditative process of pour-over coffee and how it sets the tone for a productive day.</p>
              </div>
              <div className="border-b border-black/5 pb-6">
                <span className="text-[10px] font-bold text-[#d35400] uppercase tracking-[0.2em] mb-2 block">Winter 2025</span>
                <h4 className="text-xl font-serif font-bold mb-3">Sourcing from the Source</h4>
                <p className="text-sm text-gray-600">A journey to the high-altitude tea gardens of Darjeeling to meet the families behind our exclusive blends.</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#d35400] uppercase tracking-[0.2em] mb-2 block">Autumn 2025</span>
                <h4 className="text-xl font-serif font-bold mb-3">The Sustainable Pantry</h4>
                <p className="text-sm text-gray-600">Practical tips for reducing waste and choosing ethically produced essentials for your home.</p>
              </div>
            </div>
          )
        });
        break;
      case 'privacy':
        navigate('/privacy');
        break;
      case 'terms':
        navigate('/terms');
        break;
      case 'member-vault':
        if (pathname !== '/') navigate('/');
        setTimeout(() => {
          window.scrollTo({ top: document.getElementById('member-vault-section')?.offsetTop || 2000, behavior: 'smooth' });
        }, 60);
        break;
      case 'departments':
        if (pathname !== '/') navigate('/');
        setTimeout(() => {
          window.scrollTo({ top: document.getElementById('menu-section')?.offsetTop || 800, behavior: 'smooth' });
        }, 60);
        break;
      default:
        break;
    }
  };

  if (pathname === '/privacy' || pathname === '/terms') {
    return (
      <>
        <LegalPages
          page={pathname === '/privacy' ? 'privacy' : 'terms'}
          onBackToStore={() => navigate('/')}
          onNavigate={(p) => navigate(p)}
        />
        <CookieBanner onNavigatePrivacy={() => navigate('/privacy')} />
        <Toaster position="top-right" richColors />
      </>
    );
  }

  if (!KNOWN_PATHS.has(pathname)) {
    return (
      <>
        <NotFound onGoHome={() => navigate('/')} />
        <CookieBanner onNavigatePrivacy={() => navigate('/privacy')} />
        <Toaster position="top-right" richColors />
      </>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fdfbf7] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#d35400] border-t-transparent rounded-full animate-spin" aria-label="Loading storefront" />
      </div>
    );
  }

  if (profileTab && user) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#fdfbf7] flex items-center justify-center"><div className="w-10 h-10 border-4 border-[#d35400] border-t-transparent rounded-full animate-spin" /></div>}>
        <Profile 
          user={user} 
          onLogout={handleLogout} 
          onBackToStore={() => { setProfileTab(null); navigate('/'); }} 
          onUpdateUser={(updatedUser) => setUser(updatedUser)}
          currency={currency}
          onCurrencyChange={handleCurrencyChange}
          initialTab={profileTab}
          onTabChange={(tab) => setProfileTab(tab)}
          cartItems={cartItems}
        />
        <CookieBanner onNavigatePrivacy={() => navigate('/privacy')} />
        <Toaster position="top-right" richColors />
      </Suspense>
    );
  }

  if (isAdminView && user && (user.role === 'super_admin' || user.role === 'staff' || user.role === 'accountant' || user.role === 'secretary' || user.role === 'manager' || user.role === 'counter_staff')) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#fdfbf7] flex items-center justify-center"><div className="w-10 h-10 border-4 border-[#d35400] border-t-transparent rounded-full animate-spin" /></div>}>
        <div className="min-h-screen bg-[#fdfbf7]">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 flex justify-between items-center">
            <button 
              onClick={() => { setIsAdminView(false); navigate('/'); }}
              className="text-gray-700 hover:text-[#d35400] transition-colors flex items-center gap-2 font-medium"
            >
              &larr; Back to Store
            </button>
            <div className="flex items-center gap-4">
              <CurrencyToggle currency={currency} onCurrencyChange={handleCurrencyChange} />
              <span className="text-sm font-bold text-gray-600 uppercase tracking-widest">{user.role.replace('_', ' ')}</span>
              <button onClick={handleLogout} className="text-xs font-bold text-red-600 uppercase tracking-widest hover:underline">Logout</button>
            </div>
          </div>
          <AdminDashboard user={user} currency={currency} onCurrencyChange={handleCurrencyChange} onUpdateUser={(updatedUser) => setUser(updatedUser)} onLogout={handleLogout} />
        </div>
        <Toaster position="top-right" richColors />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#fdfbf7] text-[#1a1a1a] selection:bg-[#d35400] selection:text-white font-sans">
      <Navbar 
        departments={departments}
        activeDepartment={activeDepartment}
        setActiveDepartment={setActiveDepartment}
        user={user}
        onLogout={handleLogout}
        onLoginClick={() => {
          setAuthMode('login');
          setShowAuth(true);
        }}
        onSignUpClick={() => {
          setAuthMode('signup');
          setShowAuth(true);
        }}
        onProfileClick={(tab) => setProfileTab(tab)}
        cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
        onCartClick={() => setIsCartOpen(true)}
        currency={currency}
        onCurrencyChange={handleCurrencyChange}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />
      
      <main className="pt-24 min-h-screen bg-[#fdfbf7]">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/80 border border-black/5 rounded-2xl px-6 py-5 shadow-sm">
            <div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1a1a1a] tracking-tight">
                Artisanal Coffee, Pastries &amp; Pantry Goods
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Crafted fresh daily for delivery, counter pickup, or in-shop dining.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                trackEvent('cta_click', 'shop_collection');
                const target = document.getElementById('menu-section');
                if (target) target.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-6 py-3 rounded-xl bg-[#d35400] hover:bg-[#b34700] text-white text-sm font-bold tracking-wide transition-colors whitespace-nowrap shadow-md shadow-[#d35400]/20"
            >
              Explore Collection
            </button>
          </div>
        </section>

        <div id="menu-section" className="scroll-mt-24" />

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 border-b border-black/5 pb-4 gap-4">
            <h2 className="text-3xl font-serif font-medium text-[#1a1a1a] tracking-tight italic">Our Collection</h2>
            <div className="flex flex-wrap items-center gap-4">
              <FilterDropdown 
                label="Department"
                value={activeDepartment}
                options={['All', ...departments.filter(dept => dept.toLowerCase() !== 'all')]}
                onChange={setActiveDepartment}
              />
              <FilterDropdown 
                label="Show"
                value={itemsToShow}
                options={[20, 50, 100, 200]}
                onChange={(val) => setItemsToShow(Number(val))}
              />
              <span className="text-[11px] text-gray-600 font-bold uppercase tracking-[0.2em] hidden md:inline">
                {Math.min(filteredProducts.length, itemsToShow)} / {filteredProducts.length} Items
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
            {filteredProducts
              .sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }))
              .slice(0, itemsToShow)
              .map(product => (
                <ProductCard 
                  key={product.id} 
                  product={product} 
                  onAddToCart={() => {
                    const hasOptions = (product.options && Object.keys(product.options).length > 0) || 
                                      product.department === 'Coffee' || 
                                      product.department === 'Tea & Other';
                    if (hasOptions) {
                      setSelectedProduct(product);
                    } else {
                      addToCart(product);
                    }
                  }}
                  onViewDetails={(p) => setSelectedProduct(p)}
                  currency={currency}
                  minStockThreshold={Number(settings.minStockThreshold || 5)}
                />
              ))}
          </div>

          {filteredProducts.length === 0 && (
            <div className="text-center py-20 bg-white/50 rounded-3xl border border-black/5 mt-8">
              <p className="text-gray-600 text-lg">No products found for &ldquo;{searchQuery || activeDepartment}&rdquo;.</p>
              <button 
                onClick={() => {
                  setSearchQuery('');
                  setActiveDepartment('All');
                }}
                className="mt-4 text-[#b34700] font-bold uppercase tracking-widest hover:underline"
              >
                Reset Filters
              </button>
            </div>
          )}

          {filteredProducts.length > itemsToShow && (
            <div className="mt-12 text-center">
              <button 
                onClick={() => setItemsToShow(prev => prev + 50)}
                className="px-8 py-4 bg-[#d35400] text-white font-bold uppercase tracking-widest rounded-full hover:bg-[#b34700] transition-all shadow-lg shadow-[#d35400]/20"
              >
                Load More Products
              </button>
            </div>
          )}
        </section>

        <div id="member-vault-section" />
        <MemberVault />
      </main>

      <Cart 
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={updateCartQuantity}
        onRemove={removeFromCart}
        onCheckout={clearCart}
        user={user}
        currency={currency}
        onLogout={handleLogout}
      />

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
        currency={currency}
        user={user}
        minStockThreshold={Number(settings.minStockThreshold || 5)}
      />

      <Footer 
        user={user} 
        onLinkClick={handleFooterLink}
      />

      <InfoModal 
        isOpen={!!infoModal}
        onClose={() => setInfoModal(null)}
        title={infoModal?.title || ''}
        content={infoModal?.content || null}
      />

      <AnimatePresence>
        {showAnnouncement && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 right-6 sm:bottom-12 sm:right-12 z-50 max-w-sm bg-white p-6 rounded-2xl shadow-2xl border border-[#d35400]/20"
          >
            <button onClick={dismissAnnouncement} aria-label="Dismiss announcement" className="absolute top-4 right-4 text-gray-600 hover:text-gray-900">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
            <h3 className="text-xl font-serif font-bold text-[#1a1a1a] mb-2 pr-6">Store Announcement</h3>
            <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">{settings.announcementText}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAuth && (
          <Auth 
            onLogin={handleLogin} 
            onClose={() => setShowAuth(false)} 
            initialMode={authMode}
          />
        )}
      </AnimatePresence>
      <CookieBanner onNavigatePrivacy={() => navigate('/privacy')} />
      <Toaster position="top-right" richColors />
    </div>
  );
}


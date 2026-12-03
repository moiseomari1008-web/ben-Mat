import { Menu, Shield, User, X } from 'lucide-react';
import { useState } from 'react';
import { useApp, type PageRoute } from '../contexts/AppContext';
import { TRANSLATIONS } from '../i18n/translations';
import { BrandMark } from './BrandMark';

export function Navbar() {
  const {
    language,
    setLanguage,
    route,
    navigate,
    firebaseUser,
    effectiveRole,
    twoFactorVerified,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = TRANSLATIONS[language];

  const isStaff =
    effectiveRole === 'admin' ||
    effectiveRole === 'coordinator' ||
    effectiveRole === 'operations_manager';

  const navItems: Array<{ id: PageRoute; label: string }> = [
    { id: 'services', label: t.navServices },
    { id: 'subscriptions', label: t.navPlans },
    { id: 'how-it-works', label: t.navHowItWorks },
    { id: 'about', label: t.navAbout },
    { id: 'guides', label: t.navGuides },
  ];

  const handlePortalClick = () => {
    setMobileOpen(false);
    if (!firebaseUser || !twoFactorVerified) {
      navigate('auth');
      return;
    }
    navigate(isStaff ? 'admin-portal' : 'client-portal');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            navigate('home');
          }}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#C9A24D] rounded"
        >
          <BrandMark />
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active =
              route === item.id ||
              (item.id === 'services' && route === 'service-detail') ||
              (item.id === 'guides' && (route === 'faq' || route === 'contact' || route === 'testimonials'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  active
                    ? 'text-[#0B1D3A] border-[#C9A24D] font-semibold'
                    : 'border-transparent hover:text-[#0B1D3A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language + Portal + Primary Action */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <div className="inline-flex items-center border border-slate-200 rounded-md p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setLanguage('fr')}
              className={`px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0 ${
                language === 'fr' ? 'bg-[#0B1D3A] text-white' : 'text-slate-600 hover:text-[#0B1D3A]'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0 ${
                language === 'en' ? 'bg-[#0B1D3A] text-white' : 'text-slate-600 hover:text-[#0B1D3A]'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={handlePortalClick}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B1D3A] border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {isStaff ? <Shield className="w-3.5 h-3.5 text-[#A67E2E]" /> : <User className="w-3.5 h-3.5 text-[#A67E2E]" />}
            {firebaseUser && twoFactorVerified
              ? isStaff
                ? t.navAdminSpace
                : t.navClientSpace
              : t.navClientSpace}
          </button>

          <button
            type="button"
            onClick={() => navigate('request')}
            className="px-4 py-2 text-xs font-semibold bg-[#0B1D3A] text-white rounded-lg hover:bg-[#142B52] transition-colors whitespace-nowrap shrink-0"
          >
            {t.navRequestBtn}
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex lg:hidden items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLanguage(language === 'fr' ? 'en' : 'fr')}
            className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-md text-[#0B1D3A]"
          >
            {language === 'fr' ? 'EN' : 'FR'}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
            className="p-2 rounded-lg border border-slate-200 text-[#0B1D3A]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate(item.id);
              }}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#0B1D3A] rounded-lg hover:bg-slate-50"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate('testimonials');
            }}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#0B1D3A] rounded-lg hover:bg-slate-50"
          >
            {language === 'fr' ? 'Témoignages' : 'Testimonials'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate('contact');
            }}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#0B1D3A] rounded-lg hover:bg-slate-50"
          >
            Contact
          </button>
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            <button
              type="button"
              onClick={handlePortalClick}
              className="w-full py-2.5 text-sm font-semibold border border-slate-300 text-[#0B1D3A] rounded-lg"
            >
              {isStaff ? t.navAdminSpace : t.navClientSpace}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate('request');
              }}
              className="w-full py-2.5 text-sm font-semibold bg-[#0B1D3A] text-white rounded-lg"
            >
              {t.navRequestBtn}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

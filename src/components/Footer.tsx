import { useApp } from '../contexts/AppContext';
import { TRANSLATIONS } from '../i18n/translations';
import { BrandMark } from './BrandMark';

export function Footer() {
  const { language, setLanguage, navigate, settings } = useApp();
  const t = TRANSLATIONS[language];

  return (
    <footer className="relative overflow-hidden bg-[#0B1D3A] text-slate-300 border-t border-[#142B52]">
      <img
        src="/src/assets/images/cat_bg_verification_1796313112405.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.38] brightness-125 contrast-105 pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0B1D3A]/85 via-[#0B1D3A]/75 to-[#0B1D3A]/60 pointer-events-none"
      />
      <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-white/10">
          <div>
            <BrandMark light />
            <p className="mt-3 text-sm font-medium text-[#C9A24D]">{t.slogan}</p>
            <p className="mt-2 text-xs text-slate-300/80 leading-relaxed">{t.promise}</p>
            <p className="mt-4 text-xs text-slate-400">
              {settings.kinshasaAddress || 'Kinshasa, République démocratique du Congo'}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white tracking-wide mb-3">
              {language === 'fr' ? 'Navigation' : 'Navigation'}
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('services')} className="hover:text-[#C9A24D] transition-colors">
                  {t.navServices} (33)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('subscriptions')} className="hover:text-[#C9A24D] transition-colors">
                  {t.navPlans}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('how-it-works')} className="hover:text-[#C9A24D] transition-colors">
                  {t.navHowItWorks}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('about')} className="hover:text-[#C9A24D] transition-colors">
                  {t.navAbout}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('testimonials')} className="hover:text-[#C9A24D] transition-colors">
                  {language === 'fr' ? 'Témoignages' : 'Testimonials'}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white tracking-wide mb-3">
              {language === 'fr' ? 'Ressources & Contact' : 'Resources & Contact'}
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('guides')} className="hover:text-[#C9A24D] transition-colors">
                  {language === 'fr' ? 'Guides et conseils' : 'Guides & Advice'}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('faq')} className="hover:text-[#C9A24D] transition-colors">
                  FAQ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('request')} className="hover:text-[#C9A24D] transition-colors">
                  {t.navRequestBtn}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('contact')} className="hover:text-[#C9A24D] transition-colors">
                  Contact
                </button>
              </li>
              <li className="text-xs text-slate-400 pt-1">
                {settings.contactEmail || 'contact@benmat-services.com'}
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-white tracking-wide mb-3">
              {language === 'fr' ? 'Informations légales' : 'Legal Information'}
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('legal', { legalTab: 'cgv' })}
                  className="hover:text-[#C9A24D] transition-colors text-left"
                >
                  {t.legalCgv}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('legal', { legalTab: 'privacy' })}
                  className="hover:text-[#C9A24D] transition-colors text-left"
                >
                  {t.legalPrivacy}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('legal', { legalTab: 'mentions' })}
                  className="hover:text-[#C9A24D] transition-colors text-left"
                >
                  {t.legalNotice}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('legal', { legalTab: 'charter' })}
                  className="hover:text-[#C9A24D] transition-colors text-left"
                >
                  {t.legalCharter}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>{t.footerRights}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLanguage('fr')}
              className={language === 'fr' ? 'text-[#C9A24D] font-semibold' : 'hover:text-white'}
            >
              Français
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={language === 'en' ? 'text-[#C9A24D] font-semibold' : 'hover:text-white'}
            >
              English
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

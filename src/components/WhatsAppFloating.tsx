import { MessageCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { ALL_33_SERVICES } from '../data/catalog';
import { TRANSLATIONS } from '../i18n/translations';

export function WhatsAppFloating() {
  const { language, route, selectedServiceId, settings, navigate } = useApp();
  const t = TRANSLATIONS[language];

  const pageLabel = (() => {
    if (route === 'service-detail') {
      const svc = ALL_33_SERVICES.find((s) => s.id === selectedServiceId);
      if (svc) return language === 'fr' ? svc.nameFr : svc.nameEn;
    }
    const labels: Record<string, { fr: string; en: string }> = {
      home: { fr: 'Accueil', en: 'Home' },
      services: { fr: 'Nos 33 services', en: 'Our 33 Services' },
      subscriptions: { fr: 'Formules d’abonnement', en: 'Subscription Plans' },
      'how-it-works': { fr: 'Comment ça marche', en: 'How It Works' },
      about: { fr: 'Qui sommes-nous', en: 'About Us' },
      testimonials: { fr: 'Témoignages', en: 'Testimonials' },
      guides: { fr: 'Guides et conseils', en: 'Guides & Advice' },
      faq: { fr: 'FAQ', en: 'FAQ' },
      contact: { fr: 'Contact', en: 'Contact' },
      request: { fr: 'Faire une demande', en: 'Submit Request' },
      legal: { fr: 'Pages légales', en: 'Legal Pages' },
      auth: { fr: 'Connexion', en: 'Sign In' },
      'client-portal': { fr: 'Espace Client', en: 'Client Portal' },
      'admin-portal': { fr: 'Administration', en: 'Admin Portal' },
    };
    return labels[route]?.[language] || route;
  })();

  const rawNumber = (settings.whatsappNumber || '').replace(/[^\d]/g, '');
  const prefilled = encodeURIComponent(`${t.whatsappGreeting} : "${pageLabel}".`);
  const className =
    'fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1D3A] text-white border border-[#C9A24D] shadow-lg hover:bg-[#142B52] transition-colors text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0';

  if (rawNumber) {
    return (
      <a
        href={`https://wa.me/${rawNumber}?text=${prefilled}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp BEN-MAT SERVICES"
        className={className}
      >
        <MessageCircle className="w-4 h-4 text-[#C9A24D] shrink-0" />
        <span>WhatsApp</span>
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => navigate('contact')}
      aria-label="WhatsApp BEN-MAT SERVICES"
      className={className}
    >
      <MessageCircle className="w-4 h-4 text-[#C9A24D] shrink-0" />
      <span>WhatsApp</span>
    </button>
  );
}

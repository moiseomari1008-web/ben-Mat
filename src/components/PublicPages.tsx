import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Check,
  ChevronDown,
  Clock,
  FileCheck2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  Scale,
  Search,
  ShieldCheck,
  Star,
  Users,
  Video,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp, type LegalTab } from '../contexts/AppContext';
import { ALL_33_SERVICES, SERVICE_CATEGORIES } from '../data/catalog';
import { TRANSLATIONS } from '../i18n/translations';
import { db, logFirestoreError, OperationType } from '../lib/firebase';
import type { CmsArticle, CmsFaq, ServiceCategory } from '../types';
import { isSafeHttpUrl, isSafeMediaUrl, isValidEmail } from '../utils/urlSafety';

function CategoryIcon({ name, className = 'w-5 h-5' }: { name: ServiceCategory['iconName']; className?: string }) {
  switch (name) {
    case 'Building2':
      return <Building2 className={className} />;
    case 'Users':
      return <Users className={className} />;
    case 'Scale':
      return <Scale className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} />;
    case 'Plane':
      return <Plane className={className} />;
  }
}

export function HomePage() {
  const { language, navigate, settings, approvedReviews } = useApp();
  const t = TRANSLATIONS[language];
  const isFr = language === 'fr';

  const steps = isFr
    ? [
        { num: '01', title: 'Décrivez votre besoin', desc: 'Choisissez parmi nos 33 services ou détaillez une demande sur mesure.' },
        { num: '02', title: 'Étude sous 24 h ouvrées', desc: 'Notre équipe analyse le lieu, les pièces et les contraintes terrain à Kinshasa.' },
        { num: '03', title: 'Devis clair et détaillé', desc: 'Honoraires et provision pour frais sont séparés en toute transparence.' },
        { num: '04', title: 'Accord & paiement sécurisé', desc: 'Vous acceptez en ligne et réglez l’acompte (PayPal, carte, Mobile Money ou virement).' },
        { num: '05', title: 'Exécution & preuves réelles', desc: 'Photos, vidéos datées, reçus et rapport PDF publiés dans votre espace client.' },
      ]
    : [
        { num: '01', title: 'Describe your need', desc: 'Select from our 33 services or detail a tailored request.' },
        { num: '02', title: '24h business-day review', desc: 'Our team evaluates the location, documents, and Kinshasa field constraints.' },
        { num: '03', title: 'Clear custom quote', desc: 'Service fees and expense provisions are itemized separately and transparently.' },
        { num: '04', title: 'Approval & secure payment', desc: 'Approve online and pay the deposit via PayPal, card, Mobile Money, or wire.' },
        { num: '05', title: 'Execution & real proof', desc: 'Dated photos, videos, receipts, and PDF reports published in your client portal.' },
      ];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0B1D3A] text-white border-b border-[#C9A24D]/30">
        <img
          src={SERVICE_CATEGORIES[4].bgImage}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.32] brightness-125 contrast-105 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1D3A]/90 via-[#0B1D3A]/82 to-[#0B1D3A]/75 pointer-events-none"
        />
        <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-xs font-medium text-[#C9A24D] tracking-wide">
              <span>{t.slogan}</span>
              <span aria-hidden="true">·</span>
              <span>Kinshasa, RDC</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[46px] font-bold leading-[1.15] mt-4 text-white [text-wrap:balance]">
              {isFr ? settings.heroTitleFr || t.heroHeadline : settings.heroTitleEn || t.heroHeadline}
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              {isFr ? settings.heroSubtitleFr || t.heroSubhead : settings.heroSubtitleEn || t.heroSubhead}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('request')}
                className="px-6 py-3.5 bg-[#C9A24D] text-[#0B1D3A] font-semibold text-sm rounded-lg hover:bg-[#d8b463] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>{t.ctaPrimary}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('services')}
                className="px-5 py-3.5 border border-white/25 text-white font-medium text-sm rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                {t.ctaExplore}
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
              <span className="font-semibold text-[#C9A24D]">{t.promise}</span>
              <span aria-hidden="true">·</span>
              <span>{isFr ? 'Devis sous 24 h (jours ouvrés)' : 'Quote within 24 business hours'}</span>
              <span aria-hidden="true">·</span>
              <span>{isFr ? 'Provisions séparées sur reçus' : 'Separated receipt-backed provisions'}</span>
            </div>
          </div>

          {/* Architectural Proof Anchor Card */}
          <div className="relative overflow-hidden lg:col-span-5 flex flex-col justify-between bg-[#142B52]/90 border border-[#C9A24D]/35 rounded-xl p-6 sm:p-8 backdrop-blur-sm">
            <img
              src={SERVICE_CATEGORIES[4].bgImage}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.38] brightness-125 contrast-105 pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#142B52]/85 via-[#142B52]/75 to-[#142B52]/60 pointer-events-none"
            />
            <div className="relative z-10">
              <p className="text-xs font-semibold text-[#C9A24D] tracking-wide">
                {isFr ? 'Engagement de confiance' : 'Trust Commitment'}
              </p>
              <h2 className="font-display text-2xl font-semibold text-white mt-2">
                {isFr ? 'Vérifier. Agir. Prouver.' : 'Verify. Act. Prove.'}
              </h2>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                {isFr
                  ? 'Chaque mission confiée à BEN-MAT SERVICES à Kinshasa donne lieu à un dossier vérifiable :'
                  : 'Every mission entrusted to BEN-MAT SERVICES in Kinshasa produces a verifiable record:'}
              </p>

              <ul className="mt-5 space-y-3 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <Camera className="w-4 h-4 text-[#C9A24D] mt-0.5 shrink-0" />
                  <span>{isFr ? 'Photos et vidéos datées sur le terrain' : 'Dated on-site photos and videos'}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <FileCheck2 className="w-4 h-4 text-[#C9A24D] mt-0.5 shrink-0" />
                  <span>{isFr ? 'Reçus originaux numérisés pour chaque dépense' : 'Digitized original receipts for every expense'}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#C9A24D] mt-0.5 shrink-0" />
                  <span>{isFr ? 'Espace client privé + rapport PDF officiel' : 'Private client portal + official PDF report'}</span>
                </li>
              </ul>
            </div>

            <div className="relative z-10 mt-8 pt-5 border-t border-white/15">
              <p className="text-xs text-[#C9A24D] font-semibold">
                {isFr ? 'Formule Essentiel — Prix d’appel unique' : 'Essentiel Plan — Single Entry Offer'}
              </p>
              <p className="text-sm text-white mt-1.5 leading-relaxed">
                {isFr
                  ? `Une visite et un rapport chaque mois sur votre bien ou vos proches, à partir de ${settings.essentielPriceUsd} $ seulement.`
                  : `One visit and one report every month for your property or loved ones, starting at just $${settings.essentielPriceUsd}.`}
              </p>
              <button
                type="button"
                onClick={() => navigate('subscriptions')}
                className="mt-3 text-xs font-semibold text-[#C9A24D] hover:underline inline-flex items-center gap-1"
              >
                <span>{isFr ? 'Comparer les formules d’abonnement' : 'Compare subscription plans'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Categories Section */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-[#A67E2E] tracking-wide">
              {isFr ? 'Catalogue complet · 33 services' : 'Complete Catalog · 33 services'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1D3A] mt-1">
              {isFr ? 'Six domaines d’intervention à Kinshasa' : 'Six areas of intervention in Kinshasa'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md">{t.noPublicPricingNotice}</p>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SERVICE_CATEGORIES.map((cat) => {
            const count = ALL_33_SERVICES.filter((s) => s.categoryId === cat.id).length;
            return (
              <div
                key={cat.id}
                className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-[#C9A24D] transition-colors group"
              >
                <img
                  src={cat.bgImage}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.62] group-hover:opacity-[0.76] brightness-[1.02] contrast-[1.04] group-hover:scale-[1.03] transition-all duration-300 pointer-events-none select-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/78 to-white/22 pointer-events-none"
                />
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <span className="p-2.5 rounded-lg bg-white/90 border border-slate-200/80 text-[#0B1D3A]">
                      <CategoryIcon name={cat.iconName} className="w-5 h-5 text-[#A67E2E]" />
                    </span>
                    <span className="font-mono-tabular text-xs font-medium text-slate-600 bg-white/85 px-2 py-0.5 rounded">
                      {cat.number} · {count} {isFr ? 'services' : 'services'}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#0B1D3A] mt-4">
                    {isFr ? cat.nameFr : cat.nameEn}
                  </h3>
                  <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                    {isFr ? cat.summaryFr : cat.summaryEn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('services', { categoryId: cat.id })}
                  className="relative z-10 mt-6 pt-4 border-t border-slate-200/80 inline-flex items-center justify-between text-sm font-semibold text-[#0B1D3A] hover:text-[#A67E2E] transition-colors"
                >
                  <span>{isFr ? 'Voir les fiches détaillées' : 'View detailed sheets'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 Steps How It Works */}
      <section className="relative overflow-hidden bg-white border-y border-slate-200">
        <img
          src={SERVICE_CATEGORIES[3].bgImage}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-[0.14] brightness-[1.03] pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-white/96 via-white/92 to-white/78 pointer-events-none"
        />
        <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#A67E2E] tracking-wide">
              {isFr ? 'Méthode encadrée' : 'Structured Process'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1D3A] mt-1">
              {isFr ? 'Comment fonctionne une mission en 5 étapes' : 'How a mission works in 5 steps'}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {steps.map((st) => (
              <div key={st.num} className="border border-slate-200 rounded-xl p-5 bg-[#F8F9FB]/95">
                <span className="font-mono-tabular text-sm font-semibold text-[#A67E2E]">{st.num}</span>
                <h3 className="text-base font-semibold text-[#0B1D3A] mt-2">{st.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Testimonials */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#A67E2E]">
              {isFr ? 'Retours clients authentiques' : 'Authentic Client Feedback'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1D3A] mt-1">
              {isFr ? 'Témoignages vérifiés' : 'Verified Testimonials'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('testimonials')}
            className="text-sm font-semibold text-[#0B1D3A] hover:text-[#A67E2E] inline-flex items-center gap-1"
          >
            <span>{isFr ? 'Tous les témoignages' : 'All testimonials'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {approvedReviews.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {approvedReviews.slice(0, 3).map((rev) => (
              <div key={rev.id} className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center gap-1 text-[#C9A24D]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[#C9A24D]" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 mt-4 leading-relaxed">“{rev.comment}”</p>
                <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-500">
                  <span className="font-semibold text-[#0B1D3A]">{rev.clientName}</span>
                  {rev.country ? ` · ${rev.country}` : ''}
                  {rev.serviceName ? ` · ${rev.serviceName}` : ''}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#0B1D3A]">
                {isFr
                  ? 'Politique stricte de témoignages réels uniquement'
                  : 'Strict policy: genuine verified testimonials only'}
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                {isFr
                  ? 'Conformément à notre Charte de transparence, aucun faux avis n’est publié. Seuls les clients ayant achevé une mission réelle et donné leur accord explicite apparaissent ici.'
                  : 'In accordance with our Transparency Charter, no fabricated reviews are published. Only clients who completed a real mission and gave explicit consent appear here.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('request')}
              className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg hover:bg-[#142B52] whitespace-nowrap shrink-0"
            >
              {t.navRequestBtn}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export function ServicesPage() {
  const { language, selectedCategoryId, navigate } = useApp();
  const isFr = language === 'fr';
  const [activeCat, setActiveCat] = useState<string>(selectedCategoryId || 'all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setActiveCat(selectedCategoryId || 'all');
  }, [selectedCategoryId]);

  const filtered = ALL_33_SERVICES.filter((svc) => {
    const matchCat = activeCat === 'all' || svc.categoryId === activeCat;
    const text = `${svc.nameFr} ${svc.nameEn} ${svc.descriptionFr} ${svc.descriptionEn}`.toLowerCase();
    const matchSearch = !searchQuery.trim() || text.includes(searchQuery.trim().toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
      <div className="pb-8 border-b border-slate-200">
        <p className="text-xs font-semibold text-[#A67E2E]">
          {isFr ? 'Catalogue BEN-MAT SERVICES · 6 catégories · 33 fiches' : 'BEN-MAT SERVICES Catalog · 6 categories · 33 sheets'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
          {isFr ? 'Nos services à Kinshasa' : 'Our Services in Kinshasa'}
        </h1>
        <p className="text-sm text-slate-600 mt-2 max-w-2xl">
          {isFr
            ? 'Consultez chaque fiche détaillée. Conformément à notre règle de transparence, aucun tarif unitaire fixe n’est affiché : chaque besoin fait l’objet d’un devis personnalisé sous 24 h ouvrées.'
            : 'Explore every detailed service sheet. Per our pricing rule, no unit prices are displayed publicly: every request receives a personalized quote within 24 business hours.'}
        </p>

        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCat('all')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                activeCat === 'all'
                  ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#C9A24D]'
              }`}
            >
              {isFr ? 'Tous (33)' : 'All (33)'}
            </button>
            {SERVICE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCat(cat.id)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  activeCat === cat.id
                    ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#C9A24D]'
                }`}
              >
                {cat.number}. {isFr ? cat.nameFr : cat.nameEn}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFr ? 'Rechercher un service...' : 'Search a service...'}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
            />
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((svc) => {
          const cat = SERVICE_CATEGORIES.find((c) => c.id === svc.categoryId);
          return (
            <div
              key={svc.id}
              className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-[#C9A24D] transition-colors group"
            >
              {cat?.bgImage && (
                <>
                  <img
                    src={cat.bgImage}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.38] group-hover:opacity-[0.52] brightness-[1.02] contrast-[1.03] transition-opacity duration-300 pointer-events-none select-none"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-white/96 via-white/84 to-white/30 pointer-events-none"
                  />
                </>
              )}
              <div className="relative z-10">
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-mono-tabular font-semibold text-[#A67E2E]">#{svc.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{cat ? (isFr ? cat.nameFr : cat.nameEn) : ''}</span>
                </div>
                <h2 className="font-display text-xl font-semibold text-[#0B1D3A] mt-2">
                  {isFr ? svc.nameFr : svc.nameEn}
                </h2>
                <p className="text-sm text-slate-700 mt-2 line-clamp-3 leading-relaxed">
                  {isFr ? svc.descriptionFr : svc.descriptionEn}
                </p>
              </div>

              <div className="relative z-10 mt-6 pt-4 border-t border-slate-200/80 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigate('service-detail', { serviceId: svc.id })}
                  className="text-xs font-semibold text-[#0B1D3A] hover:text-[#A67E2E] inline-flex items-center gap-1"
                >
                  <span>{isFr ? 'Voir la fiche' : 'View details'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('request', { serviceId: svc.id, categoryId: svc.categoryId })}
                  className="px-3 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md hover:bg-[#142B52]"
                >
                  {isFr ? 'Demander' : 'Request'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ServiceDetailPage() {
  const { language, selectedServiceId, navigate } = useApp();
  const isFr = language === 'fr';
  const svc = ALL_33_SERVICES.find((s) => s.id === selectedServiceId) || ALL_33_SERVICES[0];
  const cat = SERVICE_CATEGORIES.find((c) => c.id === svc.categoryId);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-12">
      <button
        type="button"
        onClick={() => navigate('services', { categoryId: svc.categoryId })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1D3A] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{isFr ? 'Retour aux services' : 'Back to services'}</span>
      </button>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="relative overflow-hidden p-6 sm:p-10 border-b border-slate-200">
          {cat?.bgImage && (
            <>
              <img
                src={cat.bgImage}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.40] brightness-[1.02] contrast-[1.03] pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-white/96 via-white/85 to-white/30 pointer-events-none"
              />
            </>
          )}
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-mono-tabular font-semibold text-[#A67E2E]">Service #{svc.code}</span>
              <span aria-hidden="true">·</span>
              <span>{cat ? (isFr ? cat.nameFr : cat.nameEn) : ''}</span>
              <span aria-hidden="true">·</span>
              <span>{isFr ? 'Tarif sur devis personnalisé' : 'Custom quote only'}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-3">
              {isFr ? svc.nameFr : svc.nameEn}
            </h1>
            <p className="mt-4 text-base text-slate-700 leading-relaxed max-w-3xl">
              {isFr ? svc.descriptionFr : svc.descriptionEn}
            </p>

            <div className="mt-6 p-5 bg-[#F8F9FB]/92 border border-slate-200 rounded-lg">
              <h2 className="text-sm font-semibold text-[#0B1D3A]">
                {isFr ? 'Objectif de la mission' : 'Mission Objective'}
              </h2>
              <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                {isFr ? svc.objectiveFr : svc.objectiveEn}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10">

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
              {isFr ? 'Ce qui est inclus' : 'What Is Included'}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
              {(isFr ? svc.includedFr : svc.includedEn).map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#A67E2E] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
              {isFr ? 'Documents ou informations nécessaires' : 'Required Documents or Info'}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
              {(isFr ? svc.requiredDocsFr : svc.requiredDocsEn).map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <FileCheck2 className="w-4 h-4 text-[#0B1D3A] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
              {isFr ? 'Déroulement de la mission' : 'How the Mission Unfolds'}
            </h2>
            <ol className="mt-4 space-y-3 text-sm text-slate-700">
              {(isFr ? svc.processFr : svc.processEn).map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-[#A67E2E] mt-0.5">
                    0{i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
              {isFr ? 'Ce que vous recevez' : 'What You Receive'}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
              {(isFr ? svc.deliverablesFr : svc.deliverablesEn).map((deliv, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#A67E2E] mt-0.5 shrink-0" />
                  <span>{deliv}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Service FAQs */}
        <div className="mt-10 pt-8 border-t border-slate-200">
          <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
            {isFr ? 'Questions fréquentes' : 'Frequently Asked Questions'}
          </h2>
          <div className="mt-4 space-y-4">
            {svc.faqs.map((f, idx) => (
              <div key={idx} className="p-4 border border-slate-200 rounded-lg bg-[#F8F9FB]">
                <h3 className="text-sm font-semibold text-[#0B1D3A]">{isFr ? f.qFr : f.qEn}</h3>
                <p className="text-sm text-slate-600 mt-1.5">{isFr ? f.aFr : f.aEn}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            {isFr
              ? 'Aucun tarif fixe affiché : devis personnalisé transmis sous 24 h ouvrées.'
              : 'No fixed public pricing: personalized quote delivered within 24 business hours.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('request', { serviceId: svc.id, categoryId: svc.categoryId })}
            className="px-6 py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <span>{isFr ? 'Demander ce service' : 'Request This Service'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

export function SubscriptionsPage() {
  const { language, settings, navigate } = useApp();
  const isFr = language === 'fr';

  const plans = [
    {
      id: 'essentiel',
      name: 'Essentiel',
      audience: isFr ? 'Pour un bien ou un proche' : 'For one property or loved one',
      priceDisplay: isFr ? `À partir de ${settings.essentielPriceUsd} $ / mois` : `Starting at $${settings.essentielPriceUsd} / month`,
      highlight: isFr
        ? `Une visite et un rapport chaque mois sur votre bien ou vos proches, à partir de ${settings.essentielPriceUsd} $ seulement.`
        : `One visit and one report every month for your property or loved ones, starting at just $${settings.essentielPriceUsd}.`,
      features: isFr
        ? [
            '1 visite physique planifiée par mois à Kinshasa',
            'Photos et courtes vidéos datées dans l’espace client',
            '1 rapport écrit PDF mensuel BEN-MAT SERVICES',
            'Suivi simple de l’état du bien ou du proche',
          ]
        : [
            '1 scheduled physical visit per month in Kinshasa',
            'Dated photos and short videos in client portal',
            '1 monthly BEN-MAT SERVICES PDF written report',
            'Clear status monitoring of property or loved one',
          ],
    },
    {
      id: 'serenite',
      name: 'Sérénité',
      audience: isFr ? 'Pour un suivi régulier renforcé' : 'For reinforced regular oversight',
      priceDisplay: isFr ? 'Tarif sur devis configuré' : 'Configured custom quote',
      highlight:
        (isFr ? settings.sereniteSummaryFr : settings.sereniteSummaryEn) ||
        (isFr
          ? 'Fréquence adaptée (bimensuelle ou multi-points) avec gestion de petites dépenses sur provision.'
          : 'Adapted frequency (bi-monthly or multi-point) with provision-backed small expense handling.'),
      features: isFr
        ? [
            'Visites rapprochées selon calendrier validé',
            'Gestion de courses, factures ou entretien sur provision',
            'Preuves terrain + reçus numérisés systématiques',
            'Priorité sur la messagerie client et coordination proche',
          ]
        : [
            'Increased visit frequency per agreed calendar',
            'Errands, bills, or maintenance via dedicated provision',
            'Systematic field proofs + digitized receipts',
            'Priority client messaging and local contact coordination',
          ],
    },
    {
      id: 'premium',
      name: 'Premium',
      audience: isFr ? 'Patrimoine, chantier ou famille multi-besoins' : 'Multi-asset, construction, or full family care',
      priceDisplay: isFr ? 'Tarif sur devis configuré' : 'Configured custom quote',
      highlight:
        (isFr ? settings.premiumSummaryFr : settings.premiumSummaryEn) ||
        (isFr
          ? 'Accompagnement dédié multi-missions combinant foncier, chantier, proches et démarches.'
          : 'Dedicated multi-mission coverage combining land, construction, family, and administrative tasks.'),
      features: isFr
        ? [
            'Interventions multi-sites (chantier + famille + démarches)',
            'Visites inopinées et contrôles techniques renforcés',
            'Suivi analytique complet des provisions et fournisseurs',
            'Interlocuteur dédié Europe & Kinshasa',
          ]
        : [
            'Multi-site coverage (site + family + admin filings)',
            'Unannounced visits and reinforced technical checks',
            'Full analytical provision & supplier tracking',
            'Dedicated Europe & Kinshasa coordination',
          ],
    },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold text-[#A67E2E]">
          {isFr ? 'Formules d’abonnement mensuel' : 'Monthly Subscription Plans'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
          {isFr ? 'Essentiel, Sérénité et Premium' : 'Essentiel, Sérénité & Premium'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
          {isFr
            ? 'Une visite et un rapport chaque mois sur votre bien ou vos proches, à partir de 50 $ seulement. Les formules Sérénité et Premium sont ajustées sur devis selon vos biens et la fréquence souhaitée.'
            : 'One visit and one report every month for your property or loved ones, starting at just $50. Sérénité and Premium are tailored by quote according to your needs.'}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {plans.map((plan, idx) => {
          const planBg =
            idx === 0
              ? SERVICE_CATEGORIES[0].bgImage
              : idx === 1
              ? SERVICE_CATEGORIES[1].bgImage
              : SERVICE_CATEGORIES[3].bgImage;
          return (
            <div
              key={plan.id}
              className={`relative overflow-hidden rounded-xl p-7 flex flex-col justify-between border ${
                idx === 0
                  ? 'bg-[#0B1D3A] text-white border-[#C9A24D]'
                  : 'bg-white text-[#0B1D3A] border-slate-200'
              }`}
            >
              <img
                src={planBg}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                loading="lazy"
                className={`absolute inset-0 w-full h-full object-cover object-right-bottom pointer-events-none select-none ${
                  idx === 0 ? 'opacity-[0.15]' : 'opacity-[0.38] brightness-[1.02] contrast-[1.03]'
                }`}
              />
              <div
                aria-hidden="true"
                className={`absolute inset-0 pointer-events-none ${
                  idx === 0
                    ? 'bg-gradient-to-br from-[#0B1D3A]/95 via-[#0B1D3A]/88 to-[#0B1D3A]/68'
                    : 'bg-gradient-to-r from-white/96 via-white/84 to-white/30'
                }`}
              />
              <div className="relative z-10">
                <p className={`text-xs font-medium ${idx === 0 ? 'text-[#C9A24D]' : 'text-slate-500'}`}>
                  {plan.audience}
                </p>
                <h2 className="font-display text-2xl font-bold mt-1">{plan.name}</h2>
                <p className={`text-lg font-semibold mt-4 tabular-nums ${idx === 0 ? 'text-[#C9A24D]' : 'text-[#0B1D3A]'}`}>
                  {plan.priceDisplay}
                </p>
                <p className={`text-sm mt-3 leading-relaxed ${idx === 0 ? 'text-slate-200' : 'text-slate-700'}`}>
                  {plan.highlight}
                </p>

                <ul className="mt-6 pt-6 border-t border-current/15 space-y-3 text-sm">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#C9A24D] mt-0.5 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => navigate('request', { serviceId: 'autre', categoryId: 'immobilier' })}
                className={`relative z-10 mt-8 w-full py-3 rounded-lg text-sm font-semibold transition-colors ${
                  idx === 0
                    ? 'bg-[#C9A24D] text-[#0B1D3A] hover:bg-[#d8b463]'
                    : 'bg-[#0B1D3A] text-white hover:bg-[#142B52]'
                }`}
              >
                {idx === 0
                  ? isFr
                    ? 'Demander l’offre Essentiel'
                    : 'Request Essentiel Plan'
                  : isFr
                  ? `Demander un devis ${plan.name}`
                  : `Request ${plan.name} Quote`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const { language, navigate } = useApp();
  const isFr = language === 'fr';

  const stages = isFr
    ? [
        {
          n: '01',
          t: 'Le client décrit son besoin',
          d: 'Via le formulaire détaillé (catégorie, parmi les 33 services ou autre demande, commune/quartier à Kinshasa, urgence normale ou sous 48 h, documents éventuels). Un numéro de dossier unique est généré immédiatement.',
        },
        {
          n: '02',
          t: 'BEN-MAT étudie la demande',
          d: 'La coordination analyse la faisabilité terrain, les distances entre communes, les pièces fournies et les éventuels frais officiels à prévoir sur place.',
        },
        {
          n: '03',
          t: 'BEN-MAT envoie un devis sous 24 h ouvrées',
          d: 'Calculé depuis notre grille tarifaire interne confidentielle, le devis distingue clairement les honoraires BEN-MAT et la provision pour frais éventuels.',
        },
        {
          n: '04',
          t: 'Le client accepte et paie l’acompte',
          d: 'Acceptation en ligne avec validation des conditions et règlement sécurisé (PayPal, Visa/Mastercard, Mobile Money M-Pesa/Orange/Airtel en RDC ou virement international).',
        },
        {
          n: '05',
          t: 'Réalisation, preuves & rapport PDF',
          d: 'La mission est ouverte. Chaque visite datée, photo, vidéo, dépense avec reçu et rapport PDF apparaît dans votre espace client jusqu’au paiement du solde et à la clôture.',
        },
      ]
    : [
        {
          n: '01',
          t: 'Client describes the need',
          d: 'Via the detailed form (category, 33 services or custom request, Kinshasa commune/district, normal or 48h urgent timeline, supporting files). A unique file reference is generated immediately.',
        },
        {
          n: '02',
          t: 'BEN-MAT reviews the request',
          d: 'Coordination assesses field feasibility, local distances, submitted documents, and any official third-party disbursements required.',
        },
        {
          n: '03',
          t: 'BEN-MAT sends a quote within 24 business hours',
          d: 'Calculated from our confidential internal pricing grid, clearly separating BEN-MAT service fees from any expense provision.',
        },
        {
          n: '04',
          t: 'Client approves and pays the deposit',
          d: 'Online approval with terms acceptance and secure deposit payment (PayPal, Visa/Mastercard, DRC Mobile Money, or international bank wire).',
        },
        {
          n: '05',
          t: 'Execution, proofs & PDF report',
          d: 'The mission opens. Dated visits, photos, videos, receipt-backed expenses, and official PDF reports appear in your portal until balance settlement and closure.',
        },
      ];

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-12">
      <p className="text-xs font-semibold text-[#A67E2E]">
        {isFr ? 'Processus officiel en 5 étapes' : 'Official 5-Step Process'}
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
        {isFr ? 'Comment ça marche' : 'How It Works'}
      </h1>

      <div className="mt-8 space-y-4">
        {stages.map((s) => (
          <div key={s.n} className="bg-white border border-slate-200 rounded-xl p-6 flex items-start gap-5">
            <span className="font-mono-tabular text-lg font-bold text-[#A67E2E] shrink-0">{s.n}</span>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">{s.t}</h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{s.d}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="relative overflow-hidden mt-10 bg-[#0B1D3A] text-white rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <img
          src={SERVICE_CATEGORIES[2].bgImage}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.14] pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1D3A]/96 via-[#0B1D3A]/88 to-[#0B1D3A]/68 pointer-events-none"
        />
        <div className="relative z-10">
          <h3 className="font-display text-xl font-semibold">
            {isFr ? 'Prêt à confier votre dossier ?' : 'Ready to submit your request?'}
          </h3>
          <p className="text-sm text-slate-300 mt-1">
            {isFr ? 'Réponse et devis personnalisé sous 24 h ouvrées.' : 'Custom quote sent within 24 business hours.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('request')}
          className="relative z-10 px-6 py-3 bg-[#C9A24D] text-[#0B1D3A] font-semibold text-sm rounded-lg hover:bg-[#d8b463] whitespace-nowrap shrink-0"
        >
          {isFr ? 'Faire une demande' : 'Submit a Request'}
        </button>
      </div>
    </div>
  );
}

export function AboutPage() {
  const { language, settings, navigate } = useApp();
  const isFr = language === 'fr';

  const photoSlots = [
    {
      title: isFr ? 'Équipe BEN-MAT en Europe' : 'BEN-MAT Team in Europe',
      caption: settings.europeOfficeLabel || (isFr ? 'Coordination diaspora (Ben en Europe)' : 'Diaspora coordination (Ben in Europe)'),
      url: settings.teamPhotoEuropeUrl,
    },
    {
      title: isFr ? 'Équipe terrain à Kinshasa' : 'Kinshasa Field Team',
      caption: isFr ? 'Associé & Coordonnatrice à Kinshasa' : 'Partner & Coordinator in Kinshasa',
      url: settings.teamPhotoKinshasaUrl,
    },
    {
      title: isFr ? 'Bureau BEN-MAT SERVICES à Kinshasa' : 'BEN-MAT SERVICES Office in Kinshasa',
      caption: settings.kinshasaAddress || 'Kinshasa, RDC',
      url: settings.officePhotoUrl,
    },
  ];

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12">
      <p className="text-xs font-semibold text-[#A67E2E]">BEN-MAT SERVICES · Kinshasa & Diaspora</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
        {isFr ? 'Qui sommes-nous ?' : 'Who We Are'}
      </h1>
      <p className="mt-4 text-base text-slate-700 leading-relaxed max-w-3xl">
        {isFr
          ? 'BEN-MAT SERVICES est né d’un constat simple : la diaspora congolaise investit et soutient ses proches au pays mais manque d’un relais neutre, structuré et capable de prouver chaque intervention sur le terrain. Avec une coordination en Europe et une équipe opérationnelle à Kinshasa, nous agissons selon un triptyque exigeant : Vérifier — Agir — Prouver.'
          : 'BEN-MAT SERVICES was founded to address a clear reality: the Congolese diaspora invests and supports loved ones back home but lacks a neutral, structured local relay able to prove every action on the ground. With coordination in Europe and an operational team in Kinshasa, we operate by three pillars: Verify — Act — Prove.'}
      </p>

      {/* Authentic Real Photo Slots (no stock images allowed) */}
      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        {photoSlots.map((slot, idx) => (
          <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            {isSafeMediaUrl(slot.url) ? (
              <img
                src={slot.url}
                alt={slot.title}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover"
              />
            ) : (
              <div className="w-full h-56 bg-[#0B1D3A] flex flex-col items-center justify-center p-6 text-center">
                <Camera className="w-8 h-8 text-[#C9A24D]" />
                <p className="text-xs font-semibold text-white mt-3">{slot.title}</p>
                <p className="text-xs text-slate-300 mt-1">
                  {isFr
                    ? 'Emplacement réservé aux photographies réelles BEN-MAT (modifiable dans le CMS Admin)'
                    : 'Reserved slot for authentic BEN-MAT photography (editable in Admin CMS)'}
                </p>
              </div>
            )}
            <div className="p-4">
              <h3 className="text-sm font-semibold text-[#0B1D3A]">{slot.title}</h3>
              <p className="text-xs text-slate-600 mt-1">{slot.caption}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Method & Transparency Charter */}
      <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6">
          <img
            src={SERVICE_CATEGORIES[4].bgImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.36] brightness-[1.02] contrast-[1.03] pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-white/96 via-white/85 to-white/32 pointer-events-none"
          />
          <div className="relative z-10">
            <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
              {isFr ? 'Notre méthode de travail' : 'Our Working Method'}
            </h2>
            <p className="text-sm text-slate-700 mt-3 leading-relaxed">
              {isFr
                ? 'Aucun travail ne démarre sans périmètre écrit et devis accepté. Sur place, chaque visite est datée et documentée par des preuves visuelles réelles et des reçus numérisés, puis consolidée dans un rapport PDF archivé dans votre espace personnel.'
                : 'No work begins without a written scope and accepted quote. On site, every visit is dated and backed by genuine visual evidence and digitized receipts, then compiled into a PDF report archived in your client portal.'}
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6">
          <img
            src={SERVICE_CATEGORIES[2].bgImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.36] brightness-[1.02] contrast-[1.03] pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-white/96 via-white/85 to-white/32 pointer-events-none"
          />
          <div className="relative z-10">
            <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
              {isFr ? 'Charte de transparence' : 'Transparency Charter'}
            </h2>
            <p className="text-sm text-slate-700 mt-3 leading-relaxed">
              {isFr
                ? 'Les provisions confiées pour régler des dépenses pour votre compte (matériaux, taxes, frais médicaux ou scolaires) sont strictement séparées des honoraires de BEN-MAT SERVICES et justifiées au centime près par des reçus.'
                : 'Provisions entrusted to pay third-party costs on your behalf (materials, taxes, medical or school fees) are strictly separated from BEN-MAT SERVICES fees and justified to the dollar with receipts.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('legal', { legalTab: 'charter' })}
              className="mt-4 text-xs font-semibold text-[#A67E2E] hover:underline"
            >
              {isFr ? 'Lire la Charte complète →' : 'Read full Charter →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TestimonialsPage() {
  const { language, approvedReviews, navigate } = useApp();
  const isFr = language === 'fr';

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12">
      <p className="text-xs font-semibold text-[#A67E2E]">
        {isFr ? 'Avis vérifiés après mission réelle' : 'Verified post-mission reviews'}
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
        {isFr ? 'Témoignages clients' : 'Client Testimonials'}
      </h1>
      <p className="text-sm text-slate-600 mt-2 max-w-2xl">
        {isFr
          ? 'Seuls les avis déposés par des clients ayant effectivement réalisé une mission avec BEN-MAT SERVICES et ayant consenti à leur publication apparaissent sur cette page.'
          : 'Only reviews submitted by clients who completed a real mission with BEN-MAT SERVICES and consented to publication appear on this page.'}
      </p>

      {approvedReviews.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {approvedReviews.map((rev) => (
            <div key={rev.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-1 text-[#C9A24D]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[#C9A24D]" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 mt-4 leading-relaxed">“{rev.comment}”</p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500">
                <span className="font-semibold text-[#0B1D3A]">{rev.clientName}</span>
                {rev.country ? ` · ${rev.country}` : ''}
                {rev.serviceName ? ` · ${rev.serviceName}` : ''}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-8 bg-white border border-slate-200 rounded-xl p-8">
          <p className="text-sm text-slate-700">
            {isFr
              ? 'Aucun témoignage public n’est encore affiché pour le moment. Dès la clôture d’une mission, chaque client peut évaluer la prestation depuis son Espace Client et autoriser la publication de son avis.'
              : 'No public testimonials are displayed yet. Upon mission completion, clients can submit a rating from their Client Portal and authorize publication.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('request')}
            className="mt-4 px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
          >
            {isFr ? 'Démarrer une demande' : 'Start a Request'}
          </button>
        </div>
      )}
    </div>
  );
}

export function GuidesPage() {
  const { language, articles, navigate } = useApp();
  const isFr = language === 'fr';
  const [topicFilter, setTopicFilter] = useState<'all' | CmsArticle['topic']>('all');
  const [activeArticle, setActiveArticle] = useState<CmsArticle | null>(null);

  const visible = articles.filter((a) => topicFilter === 'all' || a.topic === topicFilter);

  const topicLabels: Record<CmsArticle['topic'], { fr: string; en: string }> = {
    land: { fr: 'Vérifier un terrain', en: 'Verify Land' },
    construction: { fr: 'Construire à distance', en: 'Build Remotely' },
    scam_prevention: { fr: 'Éviter les arnaques', en: 'Avoid Scams' },
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-[#A67E2E]">
            {isFr ? 'Ressources pratiques diaspora' : 'Practical Diaspora Resources'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
            {isFr ? 'Guides et conseils' : 'Guides & Advice'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('faq')}
            className="px-4 py-2 text-xs font-semibold border border-slate-200 bg-white rounded-lg text-[#0B1D3A] hover:border-[#C9A24D]"
          >
            {isFr ? 'Consulter la FAQ' : 'View FAQ'}
          </button>
          <button
            type="button"
            onClick={() => navigate('contact')}
            className="px-4 py-2 text-xs font-semibold bg-[#0B1D3A] text-white rounded-lg"
          >
            Contact
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTopicFilter('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
            topicFilter === 'all' ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          {isFr ? 'Tous les thèmes' : 'All topics'}
        </button>
        {(['land', 'construction', 'scam_prevention'] as const).map((tKey) => (
          <button
            key={tKey}
            type="button"
            onClick={() => setTopicFilter(tKey)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
              topicFilter === tKey ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {topicLabels[tKey][language]}
          </button>
        ))}
      </div>

      {activeArticle ? (
        <div className="relative overflow-hidden mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <img
            src={
              activeArticle.topic === 'land'
                ? SERVICE_CATEGORIES[0].bgImage
                : activeArticle.topic === 'construction'
                ? SERVICE_CATEGORIES[3].bgImage
                : SERVICE_CATEGORIES[4].bgImage
            }
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute top-0 right-0 w-full h-52 object-cover object-right-bottom opacity-[0.36] brightness-[1.02] pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute top-0 right-0 w-full h-52 bg-gradient-to-r from-white/96 via-white/84 to-white/30 pointer-events-none"
          />
          <div className="relative z-10">
            <button
              type="button"
              onClick={() => setActiveArticle(null)}
              className="text-xs font-semibold text-[#A67E2E] inline-flex items-center gap-1 mb-4"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isFr ? 'Retour aux guides' : 'Back to guides'}</span>
            </button>
            <p className="text-xs text-slate-500">
              {topicLabels[activeArticle.topic][language]} · {activeArticle.readTimeMinutes || 5} min
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1D3A] mt-2">
              {isFr ? activeArticle.titleFr : activeArticle.titleEn}
            </h2>
            {isSafeHttpUrl(activeArticle.videoUrl) && (
              <div className="mt-5 p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
                  <Video className="w-4 h-4 text-[#A67E2E]" />
                  {isFr ? 'Vidéo conseil associée' : 'Associated video guide'}
                </span>
                <a
                  href={activeArticle.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#A67E2E] underline"
                >
                  {isFr ? 'Ouvrir la vidéo' : 'Open video'}
                </a>
              </div>
            )}
            <p className="mt-6 text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {isFr ? activeArticle.bodyFr || activeArticle.summaryFr : activeArticle.bodyEn || activeArticle.summaryEn}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((art) => {
            const topicBg =
              art.topic === 'land'
                ? SERVICE_CATEGORIES[0].bgImage
                : art.topic === 'construction'
                ? SERVICE_CATEGORIES[3].bgImage
                : SERVICE_CATEGORIES[4].bgImage;
            return (
              <div key={art.id} className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between group">
                <img
                  src={topicBg}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.42] group-hover:opacity-[0.55] brightness-[1.02] contrast-[1.03] transition-opacity duration-300 pointer-events-none select-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/82 to-white/28 pointer-events-none"
                />
                <div className="relative z-10">
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-[#A67E2E]" />
                    <span>{topicLabels[art.topic][language]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{art.readTimeMinutes || 5} min</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#0B1D3A] mt-3">
                    {isFr ? art.titleFr : art.titleEn}
                  </h2>
                  <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                    {isFr ? art.summaryFr : art.summaryEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveArticle(art)}
                  className="relative z-10 mt-6 pt-4 border-t border-slate-200/80 text-xs font-semibold text-[#0B1D3A] hover:text-[#A67E2E] inline-flex items-center gap-1"
                >
                  <span>{isFr ? 'Lire le guide' : 'Read guide'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FaqPage() {
  const { language, faqs, navigate } = useApp();
  const isFr = language === 'fr';
  const [catFilter, setCatFilter] = useState<'all' | CmsFaq['category']>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const catLabels: Record<CmsFaq['category'], { fr: string; en: string }> = {
    payments: { fr: 'Paiements', en: 'Payments' },
    delays: { fr: 'Délais', en: 'Turnaround' },
    confidentiality: { fr: 'Confidentialité', en: 'Privacy' },
    missions: { fr: 'Missions', en: 'Missions' },
    quotes: { fr: 'Devis', en: 'Quotes' },
    provisions: { fr: 'Provisions', en: 'Provisions' },
    refunds: { fr: 'Remboursements', en: 'Refunds' },
  };

  const filtered = faqs.filter((f) => catFilter === 'all' || f.category === catFilter);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12">
      <p className="text-xs font-semibold text-[#A67E2E]">FAQ</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
        {isFr ? 'Questions fréquentes' : 'Frequently Asked Questions'}
      </h1>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
            catFilter === 'all' ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          {isFr ? 'Toutes' : 'All'}
        </button>
        {(Object.keys(catLabels) as Array<CmsFaq['category']>).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setCatFilter(key)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
              catFilter === key ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {catLabels[key][language]}
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-3">
        {filtered.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="w-full px-6 py-4 flex items-center justify-between text-left gap-4"
              >
                <span className="text-sm sm:text-base font-semibold text-[#0B1D3A]">
                  {isFr ? item.questionFr : item.questionEn}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="px-6 pb-5 pt-1 text-sm text-slate-600 border-t border-slate-100 leading-relaxed">
                  {isFr ? item.answerFr : item.answerEn}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-10 text-center">
        <button
          type="button"
          onClick={() => navigate('contact')}
          className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
        >
          {isFr ? 'Poser une autre question' : 'Ask another question'}
        </button>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { language, settings } = useApp();
  const isFr = language === 'fr';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2 || !isValidEmail(email) || subject.trim().length < 2 || message.trim().length < 5) {
      setError(isFr ? 'Veuillez compléter tous les champs obligatoires avec un e-mail valide.' : 'Please complete all required fields with a valid email.');
      return;
    }
    setSending(true);
    try {
      const msgRef = await addDoc(collection(db, 'contactMessages'), {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        whatsapp: whatsapp.trim(),
        subject: subject.trim(),
        message: message.trim(),
        language,
        status: 'new',
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        audience: 'team',
        recipientUid: '',
        recipientEmail: 'moiseomari1008@gmail.com',
        type: 'contact_question',
        category: 'question',
        relatedEntityId: msgRef.id,
        relatedTab: 'clients',
        title: `Question Contact : ${subject.trim()}`.slice(0, 175),
        body: `${name.trim()} (${email.trim()}) : ${message.trim()}`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'contact_submitted',
          recipientEmail: email.trim(),
          subject: isFr ? 'BEN-MAT SERVICES — Message reçu' : 'BEN-MAT SERVICES — Message received',
          body: isFr
            ? `Bonjour ${name.trim()}, votre message "${subject.trim()}" a bien été transmis à l’équipe BEN-MAT SERVICES.`
            : `Hello ${name.trim()}, your message "${subject.trim()}" has been received by BEN-MAT SERVICES.`,
          notifyTeam: true,
          teamSubject: `[Contact] ${subject.trim()} — ${name.trim()}`,
          teamBody: `De: ${name.trim()} (${email.trim()}) / WhatsApp: ${whatsapp.trim()}\n\n${message.trim()}`,
        }),
      }).catch(() => {});
      setSent(true);
      setName('');
      setEmail('');
      setWhatsapp('');
      setSubject('');
      setMessage('');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, 'contactMessages');
      setError(
        isFr
          ? 'Impossible d’envoyer le message pour le moment. Vérifiez votre saisie et réessayez.'
          : 'Unable to send message right now. Please check your input and try again.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12">
      <p className="text-xs font-semibold text-[#A67E2E]">BEN-MAT SERVICES</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
        {isFr ? 'Contactez notre équipe' : 'Contact Our Team'}
      </h1>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <div className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <img
              src={SERVICE_CATEGORIES[2].bgImage}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.34] brightness-[1.02] contrast-[1.03] pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-white/96 via-white/86 to-white/38 pointer-events-none"
            />
            <div className="relative z-10 space-y-4">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#A67E2E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">{isFr ? 'Bureau Kinshasa' : 'Kinshasa Office'}</p>
                  <p className="text-sm font-medium text-[#0B1D3A] mt-0.5">
                    {settings.kinshasaAddress || 'Kinshasa, RDC (adresse à confirmer)'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#A67E2E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">{isFr ? 'E-mail professionnel' : 'Business Email'}</p>
                  <p className="text-sm font-medium text-[#0B1D3A] mt-0.5">
                    {settings.contactEmail || 'contact@benmat-services.com'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-[#A67E2E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">{isFr ? 'Téléphone' : 'Phone'}</p>
                  <p className="text-sm font-medium text-[#0B1D3A] mt-0.5">
                    {settings.phoneDisplay || 'À configurer dans l’administration'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageCircle className="w-5 h-5 text-[#A67E2E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">WhatsApp</p>
                  <p className="text-sm font-medium text-[#0B1D3A] mt-0.5">
                    {settings.whatsappNumber || (isFr ? 'Numéro WhatsApp configurable dans l’administration' : 'WhatsApp number configurable in Admin')}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-3 border-t border-slate-200/80">
                <Clock className="w-5 h-5 text-[#A67E2E] shrink-0 mt-0.5" />
                <p className="text-xs text-slate-700">
                  {isFr ? 'Réponse aux demandes de devis sous 24 heures (jours ouvrés).' : 'Quote responses within 24 hours on business days.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {sent ? (
            <div className="py-8 text-center">
              <Check className="w-10 h-10 text-emerald-600 mx-auto" />
              <h2 className="font-display text-2xl font-bold text-[#0B1D3A] mt-3">
                {isFr ? 'Message envoyé avec succès' : 'Message Sent Successfully'}
              </h2>
              <p className="text-sm text-slate-600 mt-2">
                {isFr ? 'Notre équipe vous répondra dans les plus brefs délais.' : 'Our team will get back to you shortly.'}
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-5 px-4 py-2 text-xs font-semibold bg-[#0B1D3A] text-white rounded-lg"
              >
                {isFr ? 'Envoyer un autre message' : 'Send another message'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
                {isFr ? 'Envoyer un message rapide' : 'Send a Quick Message'}
              </h2>
              {error && <p className="text-xs font-medium text-red-600">{error}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isFr ? 'Nom complet *' : 'Full name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isFr ? 'Adresse e-mail *' : 'Email address *'}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp</label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+32 / +33 / +243..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isFr ? 'Objet *' : 'Subject *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isFr ? 'Votre message *' : 'Your message *'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="px-6 py-2.5 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52] disabled:opacity-50"
              >
                {sending ? (isFr ? 'Envoi...' : 'Sending...') : isFr ? 'Envoyer le message' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function LegalPage() {
  const { language, selectedLegalTab, navigate, settings } = useApp();
  const isFr = language === 'fr';
  const [tab, setTab] = useState<LegalTab>(selectedLegalTab);

  useEffect(() => {
    setTab(selectedLegalTab);
  }, [selectedLegalTab]);

  const tabs: Array<{ id: LegalTab; label: string }> = [
    { id: 'cgv', label: isFr ? 'Conditions générales de vente' : 'Terms of Sale' },
    { id: 'privacy', label: isFr ? 'Politique de confidentialité' : 'Privacy Policy' },
    { id: 'mentions', label: isFr ? 'Mentions légales' : 'Legal Notice' },
    { id: 'charter', label: isFr ? 'Charte de transparence' : 'Transparency Charter' },
  ];

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12">
      <p className="text-xs font-semibold text-[#A67E2E]">
        {isFr
          ? 'Projets de textes légaux — à faire valider par un juriste avant ouverture commerciale'
          : 'Draft legal texts — subject to legal counsel review prior to commercial launch'}
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
        {isFr ? 'Informations légales & Charte' : 'Legal Information & Charter'}
      </h1>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              navigate('legal', { legalTab: item.id });
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${
              tab === item.id ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-sm text-slate-700 leading-relaxed space-y-4">
        {tab === 'cgv' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#0B1D3A]">
              {isFr ? 'Projet de Conditions Générales de Vente (CGV)' : 'Draft Terms & Conditions of Sale'}
            </h2>
            <p>
              <strong>1. Devis et commande :</strong> Toute prestation (hors abonnement mensuel validé) fait l’objet d’un devis personnalisé transmis sous 24 h ouvrées, distinguant les honoraires BEN-MAT SERVICES et la provision pour frais. La commande devient ferme après acceptation écrite/électronique et paiement de l’acompte.
            </p>
            <p>
              <strong>2. Provisions pour frais :</strong> Les fonds confiés au titre des provisions sont conservés sur un compte séparé des fonds propres de l’entreprise et affectés exclusivement aux dépenses validées de la mission, justifiées par des reçus.
            </p>
            <p>
              <strong>3. Solde, annulation et remboursement :</strong> Le solde des honoraires est exigible à la remise du rapport final. Tout reliquat de provision non utilisé est restitué au client. En cas d’annulation avant démarrage, l’acompte non engagé fait l’objet d’un décompte selon les modalités validées avec le juriste conseil.
            </p>
            <p>
              <strong>4. Abonnements et résiliation :</strong> Les formules mensuelles (Essentiel dès 50 $/mois, Sérénité, Premium) sont résiliables depuis l’espace client selon le préavis fixé avant la prochaine date d’échéance.
            </p>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#0B1D3A]">
              {isFr ? 'Projet de Politique de Confidentialité (RGPD)' : 'Draft Privacy Policy (GDPR)'}
            </h2>
            <p>
              <strong>1. Données collectées :</strong> Identité, pays de résidence, fuseau horaire, e-mail, WhatsApp, description des besoins, pièces justificatives déposées (titres, plans, photos) et contacts proches désignés à Kinshasa. Aucune donnée de carte bancaire n’est stockée par BEN-MAT SERVICES.
            </p>
            <p>
              <strong>2. Finalité et cloisonnement :</strong> Les données servent exclusivement à l’étude des devis, à l’exécution des missions et au suivi client. Les documents d’un client ne sont jamais accessibles à d’autres clients. Les proches à Kinshasa n’ont aucun accès aux paiements.
            </p>
            <p>
              <strong>3. Droits RGPD :</strong> Conformément au RGPD pour les résidents européens, vous disposez d’un droit d’accès, de rectification, de portabilité et de suppression en écrivant à {settings.contactEmail || 'contact@benmat-services.com'}.
            </p>
          </>
        )}

        {tab === 'mentions' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#0B1D3A]">
              {isFr ? 'Projet de Mentions Légales' : 'Draft Legal Notice'}
            </h2>
            <ul className="space-y-2">
              <li><strong>Raison sociale :</strong> BEN-MAT SERVICES</li>
              <li><strong>Numéro RCCM :</strong> {settings.rccmNumber || 'À compléter après validation juridique'}</li>
              <li><strong>Adresse du siège :</strong> {settings.kinshasaAddress || 'Kinshasa, RDC (à compléter)'}</li>
              <li><strong>Contact :</strong> {settings.contactEmail || 'contact@benmat-services.com'}</li>
              <li><strong>Responsable de publication :</strong> Direction BEN-MAT SERVICES (à confirmer)</li>
              <li><strong>Hébergement :</strong> Plateforme sécurisée HTTPS / SSL avec sauvegardes automatiques quotidiennes</li>
            </ul>
          </>
        )}

        {tab === 'charter' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#0B1D3A]">
              {isFr ? 'Charte de Transparence BEN-MAT SERVICES' : 'BEN-MAT SERVICES Transparency Charter'}
            </h2>
            <p>
              <strong>VÉRIFIER :</strong> Nous constatons factuellement sur place avant toute décision ou engagement financier.
            </p>
            <p>
              <strong>AGIR :</strong> Nous exécutons votre mandat avec rigueur, impartialité et respect de votre budget validé.
            </p>
            <p>
              <strong>PROUVER :</strong> Chaque visite est datée, chaque dépense est accompagnée d’un reçu original numérisé, et chaque mission se conclut par un rapport écrit officiel au format PDF.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

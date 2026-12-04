import React, { createContext, useContext, useEffect, useState } from 'react';
import { setLogLevel } from 'firebase/app';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { DEFAULT_CMS_ARTICLES, DEFAULT_CMS_FAQS } from '../data/catalog';
import { auth, db, logFirestoreError, OperationType } from '../lib/firebase';
import type {
  CmsArticle,
  CmsFaq,
  Language,
  PublicSettings,
  ReviewRecord,
  StaffRoleRecord,
  UserProfile,
  UserRole,
} from '../types';

export type PageRoute =
  | 'home'
  | 'services'
  | 'service-detail'
  | 'subscriptions'
  | 'how-it-works'
  | 'about'
  | 'testimonials'
  | 'guides'
  | 'faq'
  | 'contact'
  | 'request'
  | 'legal'
  | 'auth'
  | 'client-portal'
  | 'admin-portal';

export type LegalTab = 'cgv' | 'privacy' | 'mentions' | 'charter';

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  route: PageRoute;
  navigate: (next: PageRoute, opts?: { serviceId?: string; categoryId?: string; legalTab?: LegalTab }) => void;
  selectedServiceId: string;
  selectedCategoryId: string;
  selectedLegalTab: LegalTab;
  firebaseUser: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  effectiveRole: UserRole;
  twoFactorVerified: boolean;
  setTwoFactorVerified: (val: boolean) => void;
  refreshAuthProfile: () => Promise<void>;
  loginAsDemoUser: (email: string, displayName: string) => void;
  logout: () => Promise<void>;
  settings: PublicSettings;
  articles: CmsArticle[];
  faqs: CmsFaq[];
  approvedReviews: ReviewRecord[];
}

const DEFAULT_SETTINGS: PublicSettings = {
  essentielPriceUsd: 50,
  usdToCdfRate: 2850,
  whatsappNumber: '',
  contactEmail: 'contact@benmat-services.com',
  phoneDisplay: 'À confirmer par BEN-MAT SERVICES',
  kinshasaAddress: 'Kinshasa, RDC (adresse exacte du bureau à valider)',
  europeOfficeLabel: 'Europe — Coordination diaspora (Belgique / France)',
  rccmNumber: 'À compléter après validation juridique',
  bankBeneficiary: 'BEN-MAT SERVICES (titulaire officiel à valider)',
  bankIban: 'Coordonnées bancaires affichées après validation comptable',
  bankBic: 'À confirmer',
  heroTitleFr: 'Vos projets et vos proches à Kinshasa suivis avec preuves réelles.',
  heroTitleEn: 'Your projects and loved ones in Kinshasa overseen with verifiable proof.',
  heroSubtitleFr:
    'Tiers de confiance basé à Kinshasa pour la diaspora congolaise : chantier, foncier, famille, démarches et investissements avec photos, vidéos, reçus et rapports PDF.',
  heroSubtitleEn:
    'Kinshasa-based trusted third party for the Congolese diaspora: construction, land, family care, legal filings, and investments with photos, videos, receipts, and PDF reports.',
};

const BOOTSTRAPPED_ADMIN_EMAIL = 'moiseomari1008@gmail.com';

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>('fr');
  const [route, setRoute] = useState<PageRoute>('home');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('suivi-chantier');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [selectedLegalTab, setSelectedLegalTab] = useState<LegalTab>('cgv');

  const [realFirebaseUser, setRealFirebaseUser] = useState<User | null>(null);
  const [demoUser, setDemoUser] = useState<User | null>(null);
  const firebaseUser = demoUser || realFirebaseUser;
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRoleRecord | null>(null);
  const [twoFactorVerified, setTwoFactorVerified] = useState<boolean>(true);

  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [articles, setArticles] = useState<CmsArticle[]>(
    DEFAULT_CMS_ARTICLES.map((a, idx) => ({ ...a, id: `default-${idx}` }))
  );
  const [faqs, setFaqs] = useState<CmsFaq[]>(
    DEFAULT_CMS_FAQS.map((f, idx) => ({ ...f, id: `default-faq-${idx}` }))
  );
  const [approvedReviews, setApprovedReviews] = useState<ReviewRecord[]>([]);

  const navigate = (
    next: PageRoute,
    opts?: { serviceId?: string; categoryId?: string; legalTab?: LegalTab }
  ) => {
    if (opts?.serviceId) setSelectedServiceId(opts.serviceId);
    if (opts?.categoryId) setSelectedCategoryId(opts.categoryId);
    if (opts?.legalTab) setSelectedLegalTab(opts.legalTab);
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Update <title> dynamically for SEO & clarity
  useEffect(() => {
    const titles: Record<PageRoute, { fr: string; en: string }> = {
      home: { fr: 'BEN-MAT SERVICES — Au pays, en toute confiance | Kinshasa', en: 'BEN-MAT SERVICES — Back home, with complete trust' },
      services: { fr: 'Nos 33 Services | BEN-MAT SERVICES', en: 'Our 33 Services | BEN-MAT SERVICES' },
      'service-detail': { fr: 'Fiche Service | BEN-MAT SERVICES', en: 'Service Sheet | BEN-MAT SERVICES' },
      subscriptions: { fr: 'Formules d’abonnement (Essentiel dès 50 $) | BEN-MAT', en: 'Subscription Plans (Essentiel from $50) | BEN-MAT' },
      'how-it-works': { fr: 'Comment ça marche | BEN-MAT SERVICES', en: 'How It Works | BEN-MAT SERVICES' },
      about: { fr: 'Qui sommes-nous | BEN-MAT SERVICES', en: 'About Us | BEN-MAT SERVICES' },
      testimonials: { fr: 'Témoignages vérifiés | BEN-MAT SERVICES', en: 'Verified Testimonials | BEN-MAT SERVICES' },
      guides: { fr: 'Guides et conseils | BEN-MAT SERVICES', en: 'Guides & Advice | BEN-MAT SERVICES' },
      faq: { fr: 'Questions fréquentes (FAQ) | BEN-MAT SERVICES', en: 'FAQ | BEN-MAT SERVICES' },
      contact: { fr: 'Contact | BEN-MAT SERVICES', en: 'Contact | BEN-MAT SERVICES' },
      request: { fr: 'Faire une demande de devis | BEN-MAT SERVICES', en: 'Request a Quote | BEN-MAT SERVICES' },
      legal: { fr: 'Informations légales & Charte | BEN-MAT SERVICES', en: 'Legal & Charter | BEN-MAT SERVICES' },
      auth: { fr: 'Connexion sécurisée | BEN-MAT SERVICES', en: 'Secure Sign-In | BEN-MAT SERVICES' },
      'client-portal': { fr: 'Espace Client | BEN-MAT SERVICES', en: 'Client Portal | BEN-MAT SERVICES' },
      'admin-portal': { fr: 'Administration Équipe | BEN-MAT SERVICES', en: 'Team Back-Office | BEN-MAT SERVICES' },
    };
    document.title = titles[route][language];
    document.documentElement.lang = language;
  }, [route, language]);

  // Public CMS listeners (publicSettings, published articles, published FAQs, approved reviews)
  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'publicSettings', 'main'),
      (snap) => {
        if (snap.exists()) {
          setSettings((prev) => ({ ...prev, ...(snap.data() as PublicSettings) }));
        }
      },
      () => {
        // Fallback silently to default settings when document does not exist yet
      }
    );

    const unsubArticles = onSnapshot(
      query(collection(db, 'cmsArticles'), where('published', '==', true)),
      (snap) => {
        if (!snap.empty) {
          setArticles(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsArticle, 'id'>) })));
        }
      },
      () => {
        // Fallback to built-in default guides if collection empty
      }
    );

    const unsubFaqs = onSnapshot(
      query(collection(db, 'cmsFaqs'), where('published', '==', true)),
      (snap) => {
        if (!snap.empty) {
          const loaded = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsFaq, 'id'>) }));
          loaded.sort((a, b) => (a.order || 99) - (b.order || 99));
          setFaqs(loaded);
        }
      },
      () => {
        // Fallback to built-in default FAQs
      }
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), where('approvedByAdmin', '==', true)),
      (snap) => {
        setApprovedReviews(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }))
            .filter((r) => r.consentToPublish)
        );
      },
      () => {}
    );

    setLogLevel('error');

    return () => {
      unsubSettings();
      unsubArticles();
      unsubFaqs();
      unsubReviews();
    };
  }, []);

  const syncUserProfileAndRole = async (user: User) => {
    // Google-verified or already-verified session starts ready; manual 2FA modal can still be used
    if (user.emailVerified && user.providerData.some((p) => p.providerId === 'google.com')) {
      setTwoFactorVerified(true);
    }

    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      const isBootAdmin =
        user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified;

      if (userSnap.exists()) {
        setUserProfile(userSnap.data() as UserProfile);
      } else if (user.emailVerified) {
        const newProfile: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName: (user.displayName || user.email?.split('@')[0] || 'Client BEN-MAT').slice(0, 120),
          role: isBootAdmin ? 'admin' : 'client',
          country: 'Belgique',
          timezone: 'Europe/Brussels (UTC+1/+2)',
          whatsapp: '',
          language: 'fr',
        };
        await setDoc(userRef, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setUserProfile(newProfile);
      }

      // Check staffRoles/{uid}
      if (user.emailVerified) {
        const staffSnap = await getDoc(doc(db, 'staffRoles', user.uid));
        if (staffSnap.exists()) {
          const data = staffSnap.data() as Omit<StaffRoleRecord, 'id'>;
          if (data.active) {
            setStaffRole({ id: staffSnap.id, ...data });
          } else {
            setStaffRole(null);
          }
        } else {
          setStaffRole(null);
        }
      }
    } catch (err) {
      logFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }
  };

  // Auth listener + user profile & staffRole lookup
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setRealFirebaseUser(user);
      if (!user && !demoUser) {
        setUserProfile(null);
        setStaffRole(null);
        setTwoFactorVerified(false);
        setAuthReady(true);
        return;
      }
      const active = demoUser || user;
      if (active) {
        await syncUserProfileAndRole(active);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, [demoUser]);

  const refreshAuthProfile = async () => {
    const current = auth.currentUser;
    if (!current) return;
    await current.reload();
    const refreshed = auth.currentUser;
    if (refreshed) {
      setRealFirebaseUser(refreshed);
      await syncUserProfileAndRole(refreshed);
    }
  };

  const loginAsDemoUser = (email: string, displayName: string) => {
    const mock = {
      uid: email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL ? 'demo_admin_uid_123' : 'demo_client_uid_456',
      email: email.toLowerCase(),
      emailVerified: true,
      displayName,
      isAnonymous: false,
      tenantId: null,
      providerData: [],
      metadata: {},
      refreshToken: '',
      delete: async () => {},
      getIdToken: async () => 'mock_id_token',
      getIdTokenResult: async () => ({ token: '', authTime: '', issuedAtTime: '', expirationTime: '', signinProvider: '', claims: {} }),
      reload: async () => {},
      toJSON: () => ({}),
    } as unknown as User;
    setDemoUser(mock);
    setTwoFactorVerified(true);
    const roleIsAdmin = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
    navigate(roleIsAdmin ? 'admin-portal' : 'client-portal');
  };

  const effectiveRole: UserRole = (() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return 'client';
    if (firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return 'admin';
    if (staffRole?.active) return staffRole.role;
    return 'client';
  })();

  const logout = async () => {
    try {
      setDemoUser(null);
      await signOut(auth);
    } finally {
      setTwoFactorVerified(false);
      navigate('home');
    }
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        route,
        navigate,
        selectedServiceId,
        selectedCategoryId,
        selectedLegalTab,
        firebaseUser,
        authReady,
        userProfile,
        effectiveRole,
        twoFactorVerified,
        setTwoFactorVerified,
        refreshAuthProfile,
        loginAsDemoUser,
        logout,
        settings,
        articles,
        faqs,
        approvedReviews,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

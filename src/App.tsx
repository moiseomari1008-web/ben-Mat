/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AdminPortal } from './components/AdminPortal';
import { AuthPage } from './components/AuthPage';
import { ClientPortal } from './components/ClientPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  GuidesPage,
  HomePage,
  HowItWorksPage,
  LegalPage,
  ServiceDetailPage,
  ServicesPage,
  SubscriptionsPage,
  TestimonialsPage,
} from './components/PublicPages';
import { RequestFormPage } from './components/RequestFormPage';
import { WhatsAppFloating } from './components/WhatsAppFloating';
import { AppProvider, useApp } from './contexts/AppContext';

function AppRouter() {
  const {
    route,
    navigate,
    authReady,
    firebaseUser,
    twoFactorVerified,
    effectiveRole,
    language,
  } = useApp();

  const isStaff =
    effectiveRole === 'admin' ||
    effectiveRole === 'coordinator' ||
    effectiveRole === 'operations_manager';

  const isAuthenticated = Boolean(firebaseUser && firebaseUser.emailVerified && twoFactorVerified);

  const renderPage = () => {
    if ((route === 'client-portal' || route === 'admin-portal') && !authReady) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center bg-[#F8F9FB]">
          <p className="text-sm font-medium text-slate-600">
            {language === 'fr' ? 'Chargement de votre espace sécurisé…' : 'Loading your secure portal…'}
          </p>
        </div>
      );
    }

    if ((route === 'client-portal' || route === 'admin-portal') && !isAuthenticated) {
      return <AuthPage />;
    }

    switch (route) {
      case 'home':
        return <HomePage />;
      case 'services':
        return <ServicesPage />;
      case 'service-detail':
        return <ServiceDetailPage />;
      case 'subscriptions':
        return <SubscriptionsPage />;
      case 'how-it-works':
        return <HowItWorksPage />;
      case 'about':
        return <AboutPage />;
      case 'testimonials':
        return <TestimonialsPage />;
      case 'guides':
        return <GuidesPage />;
      case 'faq':
        return <FaqPage />;
      case 'contact':
        return <ContactPage />;
      case 'request':
        return <RequestFormPage />;
      case 'legal':
        return <LegalPage />;
      case 'auth':
        if (isAuthenticated) {
          return isStaff ? <AdminPortal /> : <ClientPortal />;
        }
        return <AuthPage />;
      case 'client-portal':
        return <ClientPortal />;
      case 'admin-portal':
        if (!isStaff) {
          return (
            <div className="min-h-[60vh] flex items-center justify-center bg-[#F8F9FB] px-4">
              <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
                <h1 className="text-xl font-semibold text-[#0B1D3A]">
                  {language === 'fr' ? 'Accès réservé à l’équipe BEN-MAT' : 'Restricted to BEN-MAT Staff'}
                </h1>
                <p className="text-sm text-slate-600 mt-2">
                  {language === 'fr'
                    ? 'Votre compte est configuré en tant que client. Vous pouvez suivre vos dossiers depuis votre Espace Client.'
                    : 'Your account is configured as a client. You can track your dossiers in the Client Portal.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('client-portal')}
                  className="mt-5 px-5 py-2.5 rounded-lg bg-[#0B1D3A] text-white text-sm font-medium hover:bg-[#142B52]"
                >
                  {language === 'fr' ? 'Accéder à mon Espace Client' : 'Go to Client Portal'}
                </button>
              </div>
            </div>
          );
        }
        return <AdminPortal />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-slate-900">
      <Navbar />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <WhatsAppFloating />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}

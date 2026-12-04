import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Receipt,
  Star,
  Trash2,
  User,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { DIASPORA_COUNTRIES, TIMEZONES } from '../data/catalog';
import { db, logFirestoreError, OperationType } from '../lib/firebase';
import type {
  KinshasaContact,
  MissionEvidence,
  MissionExpense,
  MissionMessage,
  MissionRecord,
  MissionReport,
  MissionVisit,
  NotificationRecord,
  PaymentRecord,
  QuoteRecord,
  ServiceRequestRecord,
  SubscriptionRecord,
} from '../types';
import { formatTimestamp } from '../utils/imageCompress';
import { downloadQuotePdf, downloadMissionReportPdf, downloadReceiptPdf } from '../utils/pdfGenerator';
import { isSafeHttpUrl, isSafeMediaUrl } from '../utils/urlSafety';
import { PaymentModal } from './PaymentModal';

type ClientTab =
  | 'dashboard'
  | 'requests'
  | 'missions'
  | 'photos'
  | 'videos'
  | 'reports'
  | 'provisions'
  | 'payments'
  | 'messages'
  | 'reviews'
  | 'profile';

export function ClientPortal() {
  const { language, setLanguage, firebaseUser, userProfile, settings, logout, navigate } = useApp();
  const isFr = language === 'fr';
  const [tab, setTab] = useState<ClientTab>('dashboard');

  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [kinContacts, setKinContacts] = useState<KinshasaContact[]>([]);

  // All client evidences and reports across missions
  const [allEvidences, setAllEvidences] = useState<Array<MissionEvidence & { missionReferenceCode?: string; missionServiceName?: string }>>([]);
  const [allReports, setAllReports] = useState<Array<MissionReport & { missionReferenceCode?: string; missionServiceName?: string }>>([]);

  // Active mission details
  const [selectedMissionId, setSelectedMissionId] = useState<string>('');
  const [visits, setVisits] = useState<MissionVisit[]>([]);
  const [evidences, setEvidences] = useState<MissionEvidence[]>([]);
  const [expenses, setExpenses] = useState<MissionExpense[]>([]);
  const [reports, setReports] = useState<MissionReport[]>([]);
  const [messages, setMessages] = useState<MissionMessage[]>([]);
  const [messageDraft, setMessageDraft] = useState('');

  // Quote acceptance modal state
  const [acceptingQuote, setAcceptingQuote] = useState<QuoteRecord | null>(null);
  const [signatureName, setSignatureName] = useState('');
  const [termsChecked, setTermsChecked] = useState(false);

  // Payment modal state
  const [payContext, setPayContext] = useState<{
    amountUsd: number;
    feesUsd: number;
    provisionUsd: number;
    type: 'deposit' | 'balance' | 'subscription';
    description: string;
    quoteId?: string;
    missionId?: string;
    subscriptionId?: string;
  } | null>(null);

  // Profile & Kinshasa contact form
  const [profName, setProfName] = useState(userProfile?.displayName || '');
  const [profCountry, setProfCountry] = useState(userProfile?.country || 'Belgique');
  const [profTimezone, setProfTimezone] = useState(userProfile?.timezone || 'Europe/Brussels (UTC+1/+2)');
  const [profWhatsapp, setProfWhatsapp] = useState(userProfile?.whatsapp || '');
  const [profSaved, setProfSaved] = useState(false);

  const [kcName, setKcName] = useState('');
  const [kcRel, setKcRel] = useState('');
  const [kcPhone, setKcPhone] = useState('');
  const [kcCommune, setKcCommune] = useState('');

  // Review state
  const [revMissionId, setRevMissionId] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revConsent, setRevConsent] = useState(true);
  const [revSent, setRevSent] = useState(false);

  // Subscription state
  const [cancelSubId, setCancelSubId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [portalError, setPortalError] = useState('');

  useEffect(() => {
    if (userProfile) {
      setProfName(userProfile.displayName || '');
      setProfCountry(userProfile.country || 'Belgique');
      setProfTimezone(userProfile.timezone || 'Europe/Brussels (UTC+1/+2)');
      setProfWhatsapp(userProfile.whatsapp || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.email) return;
    const email = firebaseUser.email.toLowerCase();
    const uid = firebaseUser.uid;

    const onListenerError = (path: string) => (err: unknown) => {
      logFirestoreError(err, OperationType.LIST, path);
      setPortalError(
        isFr
          ? 'Impossible de synchroniser certaines données pour le moment.'
          : 'Unable to synchronize some records right now.'
      );
    };

    const unsubReq = onSnapshot(
      query(collection(db, 'requests'), where('clientEmail', '==', email)),
      (snap) => setRequests(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceRequestRecord, 'id'>) }))),
      onListenerError('requests')
    );

    const unsubQuotes = onSnapshot(
      query(collection(db, 'quotes'), where('clientEmail', '==', email)),
      (snap) => setQuotes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuoteRecord, 'id'>) }))),
      onListenerError('quotes')
    );

    const unsubMissions = onSnapshot(
      query(collection(db, 'missions'), where('clientEmail', '==', email)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionRecord, 'id'>) }));
        setMissions(list);
        if (list.length > 0) {
          setSelectedMissionId((prev) => (prev && list.some((m) => m.id === prev) ? prev : list[0].id));
        }
      },
      onListenerError('missions')
    );

    const unsubPayments = onSnapshot(
      query(collection(db, 'payments'), where('clientEmail', '==', email)),
      (snap) => setPayments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))),
      onListenerError('payments')
    );

    const unsubSubs = onSnapshot(
      query(collection(db, 'subscriptions'), where('clientEmail', '==', email)),
      (snap) => setSubscriptions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionRecord, 'id'>) }))),
      onListenerError('subscriptions')
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('recipientEmail', '==', email)),
      (snap) => {
        const all = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
          .filter((n) => n.audience !== 'admin' && n.audience !== 'team');
        all.sort((a, b) => {
          const sa = typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt ? Number((a.createdAt as { seconds: number }).seconds) : 0;
          const sb = typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt ? Number((b.createdAt as { seconds: number }).seconds) : 0;
          return sb - sa;
        });
        setNotifications(all);
      },
      onListenerError('notifications')
    );

    const unsubContacts = onSnapshot(
      collection(db, 'users', uid, 'kinshasaContacts'),
      (snap) => setKinContacts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KinshasaContact, 'id'>) }))),
      onListenerError(`users/${uid}/kinshasaContacts`)
    );

    return () => {
      unsubReq();
      unsubQuotes();
      unsubMissions();
      unsubPayments();
      unsubSubs();
      unsubNotifs();
      unsubContacts();
    };
  }, [firebaseUser, isFr]);

  // Mission subcollection listeners
  useEffect(() => {
    if (!selectedMissionId || !firebaseUser) return;
    const mId = selectedMissionId;

    const onSubError = (path: string) => (err: unknown) => {
      logFirestoreError(err, OperationType.LIST, path);
    };

    const u1 = onSnapshot(
      collection(db, 'missions', mId, 'visits'),
      (s) => setVisits(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionVisit, 'id'>) }))),
      onSubError(`missions/${mId}/visits`)
    );
    const u2 = onSnapshot(
      collection(db, 'missions', mId, 'evidences'),
      (s) => setEvidences(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionEvidence, 'id'>) }))),
      onSubError(`missions/${mId}/evidences`)
    );
    const u3 = onSnapshot(
      collection(db, 'missions', mId, 'expenses'),
      (s) => setExpenses(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionExpense, 'id'>) }))),
      onSubError(`missions/${mId}/expenses`)
    );
    const u4 = onSnapshot(
      collection(db, 'missions', mId, 'reports'),
      (s) => setReports(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionReport, 'id'>) }))),
      onSubError(`missions/${mId}/reports`)
    );
    const u5 = onSnapshot(
      collection(db, 'missions', mId, 'messages'),
      (s) => setMessages(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionMessage, 'id'>) }))),
      onSubError(`missions/${mId}/messages`)
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [selectedMissionId, firebaseUser]);

  // Global aggregate listener for all client missions (photos, videos, reports)
  useEffect(() => {
    if (missions.length === 0) {
      setAllEvidences([]);
      setAllReports([]);
      return;
    }

    const unsubs: Array<() => void> = [];
    const evidencesMap = new Map<string, Array<MissionEvidence & { missionReferenceCode?: string; missionServiceName?: string }>>();
    const reportsMap = new Map<string, Array<MissionReport & { missionReferenceCode?: string; missionServiceName?: string }>>();

    for (const m of missions) {
      const uEv = onSnapshot(
        collection(db, 'missions', m.id, 'evidences'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            missionReferenceCode: m.referenceCode,
            missionServiceName: m.serviceName,
            ...(d.data() as Omit<MissionEvidence, 'id'>),
          }));
          evidencesMap.set(m.id, list);
          const combined: Array<MissionEvidence & { missionReferenceCode?: string; missionServiceName?: string }> = [];
          for (const arr of evidencesMap.values()) combined.push(...arr);
          setAllEvidences(combined);
        },
        () => {}
      );
      unsubs.push(uEv);

      const uRep = onSnapshot(
        collection(db, 'missions', m.id, 'reports'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            missionReferenceCode: m.referenceCode,
            missionServiceName: m.serviceName,
            ...(d.data() as Omit<MissionReport, 'id'>),
          }));
          reportsMap.set(m.id, list);
          const combined: Array<MissionReport & { missionReferenceCode?: string; missionServiceName?: string }> = [];
          for (const arr of reportsMap.values()) combined.push(...arr);
          setAllReports(combined);
        },
        () => {}
      );
      unsubs.push(uRep);
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [missions]);

  if (!firebaseUser) return null;

  const activeMission = missions.find((m) => m.id === selectedMissionId) || missions[0];
  const openMissions = missions.filter((m) => m.status !== 'Terminée' && m.status !== 'Annulée');
  const pendingQuotes = quotes.filter((q) => q.status === 'sent');
  const acceptedUnpaidDeposit = quotes.filter(
    (q) => q.status === 'accepted' && !payments.some((p) => p.quoteId === q.id && p.type === 'deposit' && p.status === 'confirmed')
  );
  const amountDueTotal =
    acceptedUnpaidDeposit.reduce((acc, q) => acc + q.depositUsd, 0) +
    missions
      .filter((m) => m.status === 'En attente de solde' && !m.balancePaid)
      .reduce((acc, m) => acc + m.balanceUsd, 0);

  const handleConfirmQuote = async (decision: 'accepted' | 'refused') => {
    if (!acceptingQuote) return;
    if (decision === 'accepted' && (!termsChecked || signatureName.trim().length < 2)) return;
    try {
      await updateDoc(doc(db, 'quotes', acceptingQuote.id), {
        status: decision,
        termsAccepted: decision === 'accepted',
        signatureName: decision === 'accepted' ? signatureName.trim() : '',
        acceptedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
      const targetQuote = acceptingQuote;
      await addDoc(collection(db, 'notifications'), {
        audience: 'admin',
        recipientUid: '',
        recipientEmail: 'moiseomari1008@gmail.com',
        type: decision === 'accepted' ? 'quote_accepted' : 'quote_refused',
        category: 'transaction',
        relatedEntityId: targetQuote.id,
        relatedTab: 'quotes',
        title: (decision === 'accepted'
          ? `Devis accepté : ${targetQuote.quoteNumber}`
          : `Devis refusé : ${targetQuote.quoteNumber}`).slice(0, 175),
        body: `${targetQuote.clientName} (${targetQuote.serviceName}) — Total $${targetQuote.totalUsd.toFixed(2)} USD.`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      setAcceptingQuote(null);
      setSignatureName('');
      setTermsChecked(false);
      if (decision === 'accepted') {
        setPayContext({
          amountUsd: targetQuote.depositUsd,
          feesUsd: Math.max(0, targetQuote.depositUsd - targetQuote.provisionUsd),
          provisionUsd: Math.min(targetQuote.provisionUsd, targetQuote.depositUsd),
          type: 'deposit',
          description: `Acompte Devis ${targetQuote.quoteNumber} — ${targetQuote.serviceName}`,
          quoteId: targetQuote.id,
        });
      }
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `quotes/${acceptingQuote.id}`);
      setPortalError(isFr ? 'Impossible de mettre à jour ce devis.' : 'Unable to update this quote.');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMission || !messageDraft.trim()) return;
    const text = messageDraft.trim();
    try {
      await addDoc(collection(db, 'missions', activeMission.id, 'messages'), {
        senderUid: firebaseUser.uid,
        senderName: userProfile?.displayName || firebaseUser.email || 'Client',
        senderRole: 'client',
        body: text,
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        audience: 'team',
        recipientUid: '',
        recipientEmail: 'moiseomari1008@gmail.com',
        type: 'mission_message',
        category: 'question',
        relatedEntityId: activeMission.id,
        relatedTab: 'missions',
        title: `Message client (${activeMission.referenceCode})`.slice(0, 175),
        body: `${userProfile?.displayName || firebaseUser.email} : ${text}`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      setMessageDraft('');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `missions/${activeMission.id}/messages`);
      setPortalError(isFr ? 'Impossible d’envoyer ce message.' : 'Unable to send this message.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: profName.trim(),
        country: profCountry,
        timezone: profTimezone,
        whatsapp: profWhatsapp.trim(),
        language,
        updatedAt: serverTimestamp(),
      });
      setProfSaved(true);
      setTimeout(() => setProfSaved(false), 3000);
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      setPortalError(isFr ? 'Impossible d’enregistrer votre profil.' : 'Unable to save your profile.');
    }
  };

  const handleAddKinContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kcName.trim() || !kcRel.trim() || !kcPhone.trim()) return;
    try {
      await addDoc(collection(db, 'users', firebaseUser.uid, 'kinshasaContacts'), {
        clientUid: firebaseUser.uid,
        name: kcName.trim(),
        relationship: kcRel.trim(),
        phone: kcPhone.trim(),
        commune: kcCommune.trim(),
        notes: 'Contact proche à Kinshasa (aucun accès aux paiements)',
        canViewPayments: false,
        createdAt: serverTimestamp(),
      });
      setKcName('');
      setKcRel('');
      setKcPhone('');
      setKcCommune('');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}/kinshasaContacts`);
      setPortalError(isFr ? 'Impossible d’ajouter ce contact.' : 'Unable to add this contact.');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revMissionId || revComment.trim().length < 5) return;
    const m = missions.find((item) => item.id === revMissionId);
    const revId = `rev_${revMissionId}_${firebaseUser.uid}`;
    try {
      await setDoc(doc(db, 'reviews', revId), {
        missionId: revMissionId,
        clientUid: firebaseUser.uid,
        clientName: userProfile?.displayName || firebaseUser.displayName || 'Client BEN-MAT',
        country: userProfile?.country || 'Diaspora',
        serviceName: m?.serviceName || '',
        rating: revRating,
        comment: revComment.trim(),
        consentToPublish: revConsent,
        approvedByAdmin: false,
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        audience: 'team',
        recipientUid: '',
        recipientEmail: 'moiseomari1008@gmail.com',
        type: 'review_submitted',
        category: 'mission',
        relatedEntityId: revId,
        relatedTab: 'clients',
        title: `Nouvel avis client (${revRating}/5 ★)`.slice(0, 175),
        body: `${userProfile?.displayName || firebaseUser.email} — ${m?.serviceName || ''} : ${revComment.trim()}`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      setRevSent(true);
      setRevComment('');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, 'reviews');
      setPortalError(isFr ? 'Impossible d’enregistrer votre avis.' : 'Unable to save your review.');
    }
  };

  const handleRequestSubCancel = async (subId: string) => {
    try {
      const targetSub = subscriptions.find((s) => s.id === subId);
      await updateDoc(doc(db, 'subscriptions', subId), {
        status: 'cancellation_requested',
        cancellationReason: cancelReason.trim() || 'Demande de résiliation selon CGV',
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        audience: 'admin',
        recipientUid: '',
        recipientEmail: 'moiseomari1008@gmail.com',
        type: 'subscription_cancel',
        category: 'transaction',
        relatedEntityId: subId,
        relatedTab: 'payments',
        title: `Résiliation abonnement demandée (${targetSub?.planName || 'Essentiel'})`.slice(0, 175),
        body: `${userProfile?.displayName || firebaseUser.email} — Motif : ${cancelReason.trim() || 'Selon CGV'}`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      setCancelSubId(null);
      setCancelReason('');
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `subscriptions/${subId}`);
      setPortalError(isFr ? 'Impossible d’enregistrer la résiliation.' : 'Unable to request cancellation.');
    }
  };

  const navTabs: Array<{ id: ClientTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: isFr ? 'Tableau de bord' : 'Dashboard', icon: LayoutDashboard },
    { id: 'requests', label: isFr ? 'Mes demandes & devis' : 'Requests & Quotes', icon: FileText },
    { id: 'missions', label: isFr ? 'Mes missions' : 'My Missions', icon: FolderKanban },
    { id: 'photos', label: isFr ? 'Photos' : 'Photos', icon: Camera },
    { id: 'videos', label: isFr ? 'Vidéos' : 'Videos', icon: Video },
    { id: 'reports', label: isFr ? 'Rapports' : 'Reports', icon: FileText },
    { id: 'provisions', label: isFr ? 'Provisions & reçus' : 'Provisions', icon: Wallet },
    { id: 'payments', label: isFr ? 'Paiements & factures' : 'Payments & Invoices', icon: CreditCard },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'reviews', label: isFr ? 'Avis' : 'Reviews', icon: Star },
    { id: 'profile', label: isFr ? 'Profil & Proches' : 'Profile & Kinshasa', icon: User },
  ];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Navigation */}
        <aside className="lg:w-64 shrink-0">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-[#A67E2E]">
              {isFr ? 'ESPACE CLIENT SÉCURISÉ' : 'SECURE CLIENT PORTAL'}
            </p>
            <p className="text-sm font-bold text-[#0B1D3A] mt-1 truncate">
              {userProfile?.displayName || firebaseUser.email}
            </p>
            <p className="text-xs text-slate-500 truncate">{firebaseUser.email}</p>

            <nav className="mt-5 space-y-1">
              {navTabs.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors text-left ${
                      tab === item.id
                        ? 'bg-[#0B1D3A] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${tab === item.id ? 'text-[#C9A24D]' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => navigate('request')}
                className="w-full py-2 px-3 bg-[#C9A24D] text-[#0B1D3A] text-xs font-semibold rounded-lg hover:bg-[#d8b463]"
              >
                + {isFr ? 'Nouvelle demande' : 'New Request'}
              </button>
              <button
                type="button"
                onClick={logout}
                className="w-full py-2 px-3 border border-slate-200 text-xs font-semibold text-slate-600 rounded-lg hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isFr ? 'Déconnexion' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 space-y-6">
          {portalError && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs font-semibold text-red-700 flex items-center justify-between gap-2">
              <span>{portalError}</span>
              <button type="button" onClick={() => setPortalError('')} className="underline">
                {isFr ? 'Fermer' : 'Dismiss'}
              </button>
            </div>
          )}
          {tab === 'dashboard' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{isFr ? 'Missions en cours' : 'Active Missions'}</p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#0B1D3A] mt-1">{openMissions.length}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{isFr ? 'Prochaine visite' : 'Next Visit'}</p>
                  <p className="font-mono-tabular text-sm font-semibold text-[#0B1D3A] mt-2">
                    {openMissions[0]?.nextVisitDate || (isFr ? 'À planifier' : 'To be scheduled')}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{isFr ? 'Montants à payer' : 'Amounts Due'}</p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#A67E2E] mt-1">
                    ${amountDueTotal.toFixed(2)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{isFr ? 'Abonnements actifs' : 'Active Subscriptions'}</p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#0B1D3A] mt-1">
                    {subscriptions.filter((s) => s.status === 'active').length}
                  </p>
                </div>
              </div>

              {pendingQuotes.length > 0 && (
                <div className="bg-[#0B1D3A] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#C9A24D]">
                      {isFr ? 'Devis en attente de votre réponse' : 'Quote awaiting your approval'}
                    </p>
                    <p className="text-sm mt-1">
                      {pendingQuotes[0].quoteNumber} — {pendingQuotes[0].serviceName} (${pendingQuotes[0].totalUsd.toFixed(2)} USD)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('requests')}
                    className="px-4 py-2 bg-[#C9A24D] text-[#0B1D3A] text-xs font-semibold rounded-lg shrink-0"
                  >
                    {isFr ? 'Consulter le devis' : 'View Quote'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-lg font-bold text-[#0B1D3A]">
                      {isFr ? 'Dernières notifications' : 'Recent Notifications'}
                    </h2>
                    <Bell className="w-4 h-4 text-[#A67E2E]" />
                  </div>
                  {notifications.length > 0 ? (
                    <div className="space-y-3">
                      {notifications.slice(0, 5).map((n) => (
                        <div key={n.id} className="p-3 bg-[#F8F9FB] border border-slate-200 rounded-lg text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#0B1D3A]">{n.title}</span>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await updateDoc(doc(db, 'notifications', n.id), { read: true });
                                  } catch (err) {
                                    logFirestoreError(err, OperationType.UPDATE, `notifications/${n.id}`);
                                    setPortalError(isFr ? 'Impossible de marquer cette notification comme lue.' : 'Unable to mark notification as read.');
                                  }
                                }}
                                className="text-[#A67E2E] font-semibold"
                              >
                                {isFr ? 'Marquer lu' : 'Mark read'}
                              </button>
                            )}
                          </div>
                          <p className="text-slate-600 mt-1">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      {isFr ? 'Aucune notification pour le moment.' : 'No notifications yet.'}
                    </p>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-lg font-bold text-[#0B1D3A] mb-4">
                    {isFr ? 'Derniers rapports disponibles' : 'Latest Available Reports'}
                  </h2>
                  {reports.length > 0 ? (
                    <div className="space-y-3">
                      {reports.slice(0, 4).map((rep) => (
                        <div key={rep.id} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0B1D3A] truncate">{rep.title}</p>
                            <p className="text-[11px] text-slate-500">{rep.visitDate} · {rep.authorName}</p>
                          </div>
                          {activeMission && (
                            <button
                              type="button"
                              onClick={() => downloadMissionReportPdf({ mission: activeMission, report: rep, expenses, settings })}
                              className="px-3 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md shrink-0 inline-flex items-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      {isFr ? 'Les rapports PDF de vos missions apparaîtront ici.' : 'Your mission PDF reports will appear here.'}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'requests' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A] mb-4">
                  {isFr ? 'Mes demandes envoyées' : 'My Submitted Requests'}
                </h2>
                {requests.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {isFr ? 'Vous n’avez pas encore envoyé de demande.' : 'No requests submitted yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div key={req.id} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500 flex items-center gap-2">
                            <span className="font-mono-tabular font-semibold text-[#A67E2E]">{req.referenceCode}</span>
                            <span>·</span>
                            <span>{req.location}</span>
                            <span>·</span>
                            <span>{formatTimestamp(req.createdAt, language)}</span>
                          </div>
                          <h3 className="text-sm font-bold text-[#0B1D3A] mt-1">{req.serviceName}</h3>
                          <p className="text-xs text-slate-600 mt-1 line-clamp-2">{req.description}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#0B1D3A] shrink-0">{req.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A] mb-4">
                  {isFr ? 'Mes devis reçus' : 'Received Quotes'}
                </h2>
                {quotes.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {isFr ? 'Aucun devis reçu pour le moment (délai d’envoi : 24 h ouvrées).' : 'No quotes received yet (turnaround: 24 business hours).'}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {quotes.map((q) => {
                      const depositConfirmed = payments.some(
                        (p) => p.quoteId === q.id && p.type === 'deposit' && p.status === 'confirmed'
                      );
                      return (
                        <div key={q.id} className="p-5 border border-slate-200 rounded-xl bg-[#F8F9FB]">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <span className="font-mono-tabular text-xs font-semibold text-[#A67E2E]">{q.quoteNumber}</span>
                              <h3 className="text-base font-bold text-[#0B1D3A]">{q.serviceName}</h3>
                            </div>
                            <span className="text-xs font-semibold text-[#0B1D3A]">{q.status.toUpperCase()}</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-2">{q.scopeSummary}</p>

                          <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs border-t border-slate-200 pt-3 font-mono-tabular">
                            <div><span className="text-slate-500 block">Honoraires</span>${q.feesUsd.toFixed(2)}</div>
                            <div><span className="text-slate-500 block">Provision</span>${q.provisionUsd.toFixed(2)}</div>
                            <div><span className="text-slate-500 block">Options/Urg.</span>${(q.optionsUsd + q.urgencyFeeUsd).toFixed(2)}</div>
                            <div><span className="text-slate-500 block">Acompte</span><strong className="text-[#0B1D3A]">${q.depositUsd.toFixed(2)}</strong></div>
                            <div><span className="text-slate-500 block">Solde fin</span>${q.balanceUsd.toFixed(2)}</div>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => downloadQuotePdf(q, settings)}
                              className="px-3 py-2 border border-slate-300 bg-white text-xs font-semibold rounded-lg text-[#0B1D3A]"
                            >
                              {isFr ? 'Télécharger PDF' : 'Download PDF'}
                            </button>
                            {q.status === 'sent' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAcceptingQuote(q);
                                  setSignatureName(userProfile?.displayName || '');
                                }}
                                className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
                              >
                                {isFr ? 'Accepter et payer l’acompte' : 'Accept & Pay Deposit'}
                              </button>
                            )}
                            {q.status === 'accepted' && !depositConfirmed && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPayContext({
                                    amountUsd: q.depositUsd,
                                    feesUsd: Math.max(0, q.depositUsd - q.provisionUsd),
                                    provisionUsd: Math.min(q.provisionUsd, q.depositUsd),
                                    type: 'deposit',
                                    description: `Acompte Devis ${q.quoteNumber}`,
                                    quoteId: q.id,
                                  })
                                }
                                className="px-4 py-2 bg-[#C9A24D] text-[#0B1D3A] text-xs font-semibold rounded-lg"
                              >
                                {isFr ? 'Payer l’acompte maintenant' : 'Pay Deposit Now'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'missions' && (
            <div className="space-y-6">
              {missions.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  {isFr ? 'Aucune mission ouverte pour le moment.' : 'No open missions yet.'}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {missions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMissionId(m.id)}
                        className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                          activeMission?.id === m.id
                            ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {m.referenceCode} — {m.serviceName}
                      </button>
                    ))}
                  </div>

                  {activeMission && (
                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                        <div>
                          <span className="font-mono-tabular text-xs font-semibold text-[#A67E2E]">
                            {activeMission.referenceCode} · {activeMission.location}
                          </span>
                          <h2 className="font-display text-2xl font-bold text-[#0B1D3A] mt-1">
                            {activeMission.serviceName}
                          </h2>
                          <p className="text-xs text-slate-600 mt-1">
                            {isFr ? 'Responsable :' : 'Assigned to:'} {activeMission.assignedToName || 'Équipe BEN-MAT Kinshasa'} · {isFr ? 'Statut :' : 'Status:'} <strong>{activeMission.status}</strong>
                          </p>
                        </div>
                        {activeMission.status === 'En attente de solde' && !activeMission.balancePaid && (
                          <button
                            type="button"
                            onClick={() =>
                              setPayContext({
                                amountUsd: activeMission.balanceUsd,
                                feesUsd: activeMission.balanceUsd,
                                provisionUsd: 0,
                                type: 'balance',
                                description: `Solde Mission ${activeMission.referenceCode}`,
                                missionId: activeMission.id,
                              })
                            }
                            className="px-4 py-2.5 bg-[#C9A24D] text-[#0B1D3A] text-xs font-semibold rounded-lg shrink-0"
                          >
                            {isFr ? `Payer le solde ($${activeMission.balanceUsd.toFixed(2)})` : `Pay Balance ($${activeMission.balanceUsd.toFixed(2)})`}
                          </button>
                        )}
                      </div>

                      {/* Chronological Visits */}
                      <div>
                        <h3 className="text-sm font-bold text-[#0B1D3A] mb-3">
                          {isFr ? 'Frise chronologique des visites' : 'Chronological Visit Timeline'}
                        </h3>
                        {visits.length === 0 ? (
                          <p className="text-xs text-slate-500">{isFr ? 'Aucune visite enregistrée.' : 'No visits logged yet.'}</p>
                        ) : (
                          <div className="space-y-3">
                            {visits.map((v) => (
                              <div key={v.id} className="p-3.5 bg-[#F8F9FB] border border-slate-200 rounded-lg">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-[#0B1D3A]">{v.title}</span>
                                  <span className="font-mono-tabular text-slate-500">{v.visitDate} · {v.status}</span>
                                </div>
                                <p className="text-xs text-slate-600 mt-1">{v.summary}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Field Evidences (Photos, Videos, Receipts) */}
                      <div>
                        <h3 className="text-sm font-bold text-[#0B1D3A] mb-3">
                          {isFr ? 'Preuves terrain (photos, vidéos, reçus)' : 'Field Proofs (Photos, Videos, Receipts)'}
                        </h3>
                        {evidences.length === 0 ? (
                          <p className="text-xs text-slate-500">{isFr ? 'Aucune preuve publiée pour le moment.' : 'No field proofs published yet.'}</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {evidences.map((ev) => (
                              <div key={ev.id} className="border border-slate-200 rounded-lg overflow-hidden bg-[#F8F9FB]">
                                {isSafeMediaUrl(ev.mediaDataUrl) && ev.type !== 'video' && (
                                  <img
                                    src={ev.mediaDataUrl}
                                    alt={ev.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-40 object-cover"
                                  />
                                )}
                                <div className="p-3">
                                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                                    {ev.type === 'video' ? <Video className="w-3.5 h-3.5 text-[#A67E2E]" /> : <Camera className="w-3.5 h-3.5 text-[#A67E2E]" />}
                                    <span>{ev.capturedAt}</span>
                                  </div>
                                  <p className="text-xs font-semibold text-[#0B1D3A] mt-1">{ev.title}</p>
                                  {ev.notes && <p className="text-xs text-slate-600 mt-1">{ev.notes}</p>}
                                  {ev.locationLabel && <p className="text-[11px] text-slate-500 mt-1">{ev.locationLabel}</p>}
                                  {ev.type === 'video' && isSafeHttpUrl(ev.mediaDataUrl) && (
                                    <a href={ev.mediaDataUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-[#A67E2E] font-semibold underline mt-1 inline-block">
                                      {isFr ? 'Lire la vidéo' : 'Watch video'}
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* PDF Reports */}
                      <div>
                        <h3 className="text-sm font-bold text-[#0B1D3A] mb-3">
                          {isFr ? 'Rapports officiels PDF' : 'Official PDF Reports'}
                        </h3>
                        {reports.length === 0 ? (
                          <p className="text-xs text-slate-500">{isFr ? 'Aucun rapport PDF généré.' : 'No PDF reports generated yet.'}</p>
                        ) : (
                          <div className="space-y-2">
                            {reports.map((rep) => (
                              <div key={rep.id} className="p-3 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-semibold text-[#0B1D3A]">{rep.title}</p>
                                  <p className="text-[11px] text-slate-500">{rep.visitDate} · {rep.authorName}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => downloadMissionReportPdf({ mission: activeMission, report: rep, expenses, settings })}
                                  className="px-3 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>{isFr ? 'Télécharger PDF' : 'Download PDF'}</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === 'photos' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                  {isFr ? 'Toutes les photos de vos missions' : 'All Mission Photos'}
                </h2>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  {allEvidences.filter((e) => e.type === 'photo' || e.type === 'receipt_photo').length} {isFr ? 'photos' : 'photos'}
                </span>
              </div>
              {allEvidences.filter((e) => e.type === 'photo' || e.type === 'receipt_photo').length === 0 ? (
                <p className="text-sm text-slate-500">
                  {isFr ? 'Aucune photo publiée par l’équipe terrain pour le moment.' : 'No photos published by the field team yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {allEvidences
                    .filter((e) => e.type === 'photo' || e.type === 'receipt_photo')
                    .map((ev) => (
                      <div key={ev.id} className="border border-slate-200 rounded-lg overflow-hidden bg-[#F8F9FB]">
                        {isSafeMediaUrl(ev.mediaDataUrl) && (
                          <img
                            src={ev.mediaDataUrl}
                            alt={ev.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-48 object-cover"
                          />
                        )}
                        <div className="p-3">
                          <div className="text-[11px] text-slate-500 flex items-center justify-between">
                            <span className="font-mono-tabular font-semibold text-[#A67E2E]">{ev.missionReferenceCode}</span>
                            <span>{ev.capturedAt}</span>
                          </div>
                          <p className="text-xs font-semibold text-[#0B1D3A] mt-1">{ev.title}</p>
                          {ev.notes && <p className="text-xs text-slate-600 mt-1">{ev.notes}</p>}
                          {ev.locationLabel && <p className="text-[11px] text-slate-500 mt-1">{ev.locationLabel}</p>}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {tab === 'videos' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                  {isFr ? 'Toutes les vidéos de vos missions' : 'All Mission Videos'}
                </h2>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  {allEvidences.filter((e) => e.type === 'video').length} {isFr ? 'vidéos' : 'videos'}
                </span>
              </div>
              {allEvidences.filter((e) => e.type === 'video').length === 0 ? (
                <p className="text-sm text-slate-500">
                  {isFr ? 'Aucune vidéo publiée pour le moment.' : 'No videos published yet.'}
                </p>
              ) : (
                <div className="space-y-4">
                  {allEvidences
                    .filter((e) => e.type === 'video')
                    .map((ev) => (
                      <div key={ev.id} className="p-4 border border-slate-200 rounded-lg bg-[#F8F9FB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="text-xs text-slate-500 flex items-center gap-2">
                            <span className="font-mono-tabular font-semibold text-[#A67E2E]">{ev.missionReferenceCode}</span>
                            <span>·</span>
                            <span>{ev.capturedAt}</span>
                          </div>
                          <h3 className="text-sm font-bold text-[#0B1D3A] mt-1">{ev.title}</h3>
                          {ev.notes && <p className="text-xs text-slate-600 mt-1">{ev.notes}</p>}
                          {ev.locationLabel && <p className="text-[11px] text-slate-500 mt-1">{ev.locationLabel}</p>}
                        </div>
                        {isSafeHttpUrl(ev.mediaDataUrl) && (
                          <a
                            href={ev.mediaDataUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg shrink-0 inline-flex items-center gap-1.5"
                          >
                            <Video className="w-4 h-4 text-[#C9A24D]" />
                            <span>{isFr ? 'Lire la vidéo' : 'Watch video'}</span>
                          </a>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {tab === 'reports' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                  {isFr ? 'Tous les rapports officiels PDF' : 'All Official PDF Reports'}
                </h2>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  {allReports.length} {isFr ? 'rapports' : 'reports'}
                </span>
              </div>
              {allReports.length === 0 ? (
                <p className="text-sm text-slate-500">
                  {isFr ? 'Aucun rapport PDF disponible pour le moment.' : 'No PDF reports available yet.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {allReports.map((rep) => {
                    const missionObj = missions.find((m) => m.referenceCode === rep.missionReferenceCode) || activeMission;
                    return (
                      <div key={rep.id} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#F8F9FB]">
                        <div>
                          <div className="text-xs text-slate-500 flex items-center gap-2">
                            <span className="font-mono-tabular font-semibold text-[#A67E2E]">{rep.missionReferenceCode}</span>
                            <span>·</span>
                            <span>{rep.visitDate}</span>
                          </div>
                          <h3 className="text-sm font-bold text-[#0B1D3A] mt-1">{rep.title}</h3>
                          <p className="text-xs text-slate-600 mt-1 line-clamp-2">{rep.operationsSummary}</p>
                          <p className="text-[11px] text-slate-500 mt-1">{isFr ? 'Rédigé par :' : 'Author:'} {rep.authorName}</p>
                        </div>
                        {missionObj && (
                          <button
                            type="button"
                            onClick={() => downloadMissionReportPdf({ mission: missionObj, report: rep, expenses, settings })}
                            className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg shrink-0 inline-flex items-center gap-1.5"
                          >
                            <Download className="w-4 h-4" />
                            <span>{isFr ? 'Télécharger PDF' : 'Download PDF'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'provisions' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                {isFr ? 'Suivi transparent des provisions et dépenses' : 'Provision & Expense Tracking'}
              </h2>
              {activeMission ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono-tabular">
                    <div className="p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg">
                      <span className="text-xs text-slate-500 block">{isFr ? 'Provision versée' : 'Deposited Provision'}</span>
                      <span className="text-xl font-bold text-[#0B1D3A]">${activeMission.provisionTotalUsd.toFixed(2)} USD</span>
                    </div>
                    <div className="p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg">
                      <span className="text-xs text-slate-500 block">{isFr ? 'Total dépensé' : 'Total Spent'}</span>
                      <span className="text-xl font-bold text-[#A67E2E]">${activeMission.provisionSpentUsd.toFixed(2)} USD</span>
                    </div>
                    <div className="p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg">
                      <span className="text-xs text-slate-500 block">{isFr ? 'Solde restant' : 'Remaining Balance'}</span>
                      <span className="text-xl font-bold text-emerald-700">
                        ${Math.max(0, activeMission.provisionTotalUsd - activeMission.provisionSpentUsd).toFixed(2)} USD
                      </span>
                    </div>
                  </div>

                  {expenses.length === 0 ? (
                    <p className="text-sm text-slate-500">{isFr ? 'Aucune dépense imputée à cette mission.' : 'No expenses recorded for this mission.'}</p>
                  ) : (
                    <div className="space-y-3">
                      {expenses.map((exp) => (
                        <div key={exp.id} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-xs text-slate-500 flex items-center gap-2">
                              <Receipt className="w-3.5 h-3.5 text-[#A67E2E]" />
                              <span className="font-mono-tabular">{exp.expenseDate}</span>
                              <span>·</span>
                              <span>{exp.validated ? (isFr ? 'Validée' : 'Validated') : (isFr ? 'En vérification' : 'Pending validation')}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0B1D3A] mt-1">{exp.title}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono-tabular text-sm font-bold text-[#0B1D3A]">${exp.amountUsd.toFixed(2)}</span>
                            {isSafeMediaUrl(exp.receiptDataUrl) && (
                              <a
                                href={exp.receiptDataUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 border border-slate-200 rounded-md text-xs font-semibold text-[#0B1D3A]"
                              >
                                {isFr ? 'Voir reçu' : 'View receipt'}
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500">{isFr ? 'Sélectionnez ou ouvrez une mission pour consulter sa provision.' : 'No mission selected.'}</p>
              )}
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A] mb-4">
                  {isFr ? 'Historique des paiements, factures et reçus' : 'Payment History, Invoices & Receipts'}
                </h2>
                {payments.length === 0 ? (
                  <p className="text-sm text-slate-500">{isFr ? 'Aucun paiement enregistré.' : 'No payments recorded yet.'}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 pr-3">Réf / Reçu</th>
                          <th className="py-2 pr-3">Moyen</th>
                          <th className="py-2 pr-3">Montant</th>
                          <th className="py-2 pr-3">Statut</th>
                          <th className="py-2 text-right">PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 pr-3 font-mono-tabular">{formatTimestamp(p.createdAt, language)}</td>
                            <td className="py-3 pr-3 font-mono-tabular font-semibold text-[#0B1D3A]">{p.receiptNumber}</td>
                            <td className="py-3 pr-3">{p.method}</td>
                            <td className="py-3 pr-3 font-mono-tabular">
                              ${p.amountUsd.toFixed(2)} USD ({p.amountPaidOriginal.toLocaleString('fr-FR')} {p.currencyPaid})
                            </td>
                            <td className="py-3 pr-3">
                              {p.status}{p.isSandboxTest ? ' · Sandbox' : ''}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => downloadReceiptPdf(p, settings)}
                                className="px-2.5 py-1 bg-[#0B1D3A] text-white rounded text-[11px] font-semibold"
                              >
                                {isFr ? 'Reçu / Facture' : 'Receipt / Invoice'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Active Subscriptions & Cancellation */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                    {isFr ? 'Mes abonnements mensuels' : 'My Monthly Subscriptions'}
                  </h2>
                  <button
                    type="button"
                    onClick={async () => {
                      const subId = `sub_${Date.now()}`;
                      try {
                        const subData: Omit<SubscriptionRecord, 'id'> = {
                          clientUid: firebaseUser.uid,
                          clientEmail: (firebaseUser.email || '').toLowerCase(),
                          clientName: userProfile?.displayName || firebaseUser.email || '',
                          planId: 'essentiel',
                          planName: 'Essentiel',
                          monthlyUsd: settings.essentielPriceUsd || 50,
                          status: 'pending_payment',
                          nextBillingDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                          createdAt: serverTimestamp(),
                          updatedAt: serverTimestamp(),
                        };
                        await setDoc(doc(db, 'subscriptions', subId), subData);
                        await addDoc(collection(db, 'notifications'), {
                          audience: 'admin',
                          recipientUid: '',
                          recipientEmail: 'moiseomari1008@gmail.com',
                          type: 'subscription_created',
                          category: 'transaction',
                          relatedEntityId: subId,
                          relatedTab: 'payments',
                          title: `Nouvel abonnement Essentiel ($${subData.monthlyUsd}/mois)`.slice(0, 175),
                          body: `${subData.clientName} (${subData.clientEmail}) a initié une souscription mensuelle.`.slice(0, 480),
                          read: false,
                          createdAt: serverTimestamp(),
                        }).catch(() => {});
                        setPayContext({
                          amountUsd: subData.monthlyUsd,
                          feesUsd: subData.monthlyUsd,
                          provisionUsd: 0,
                          type: 'subscription',
                          description: `Abonnement mensuel Essentiel`,
                          subscriptionId: subId,
                        });
                      } catch (err) {
                        logFirestoreError(err, OperationType.CREATE, `subscriptions/${subId}`);
                        setPortalError(isFr ? 'Impossible d’initier la souscription.' : 'Unable to start subscription.');
                      }
                    }}
                    className="px-3.5 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
                  >
                    + {isFr ? `Souscrire Essentiel ($${settings.essentielPriceUsd}/mois)` : `Subscribe Essentiel ($${settings.essentielPriceUsd}/mo)`}
                  </button>
                </div>

                {subscriptions.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {isFr ? 'Aucun abonnement actif (Essentiel, Sérénité, Premium ou suivi de chantier).' : 'No active subscriptions yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {subscriptions.map((sub) => (
                      <div key={sub.id} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#0B1D3A]">{sub.planName} — ${sub.monthlyUsd}/mois</p>
                          <p className="text-xs text-slate-500">
                            {isFr ? 'Statut :' : 'Status:'} {sub.status} · {isFr ? 'Prochaine échéance :' : 'Next billing:'} {sub.nextBillingDate || '—'}
                          </p>
                        </div>
                        {sub.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => setCancelSubId(sub.id)}
                            className="px-3 py-1.5 border border-red-200 text-red-700 text-xs font-semibold rounded-lg"
                          >
                            {isFr ? 'Résilier selon CGV' : 'Request Cancellation'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {cancelSubId && (
                  <div className="mt-4 p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg space-y-3">
                    <p className="text-xs font-semibold text-[#0B1D3A]">
                      {isFr ? 'Confirmer la demande de résiliation :' : 'Confirm cancellation request:'}
                    </p>
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder={isFr ? 'Motif (facultatif)' : 'Reason (optional)'}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleRequestSubCancel(cancelSubId)}
                        className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded"
                      >
                        {isFr ? 'Confirmer la résiliation' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelSubId(null)}
                        className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded"
                      >
                        {isFr ? 'Annuler' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'messages' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                    {isFr ? 'Messagerie liée à la mission' : 'Mission Messaging'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeMission ? `${activeMission.referenceCode} — ${activeMission.serviceName}` : isFr ? 'Aucune mission sélectionnée' : 'No mission selected'}
                  </p>
                </div>
                {settings.whatsappNumber && (
                  <a
                    href={`https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(`Bonjour BEN-MAT, message concernant ma mission ${activeMission?.referenceCode || ''}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
                  >
                    {isFr ? 'Rejoindre sur WhatsApp' : 'Continue on WhatsApp'}
                  </a>
                )}
              </div>

              {activeMission ? (
                <>
                  <div className="space-y-3 max-h-80 overflow-y-auto p-2">
                    {messages.length === 0 ? (
                      <p className="text-xs text-slate-500">{isFr ? 'Aucun message échangé sur cette mission.' : 'No messages yet.'}</p>
                    ) : (
                      messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`p-3 rounded-lg text-xs max-w-lg ${
                            msg.senderUid === firebaseUser.uid
                              ? 'ml-auto bg-[#0B1D3A] text-white'
                              : 'bg-[#F8F9FB] border border-slate-200 text-[#0B1D3A]'
                          }`}
                        >
                          <div className="font-semibold opacity-80 mb-1">
                            {msg.senderName} · {formatTimestamp(msg.createdAt, language)}
                          </div>
                          <p>{msg.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendMessage} className="flex gap-2 pt-2">
                    <input
                      type="text"
                      value={messageDraft}
                      onChange={(e) => setMessageDraft(e.target.value)}
                      placeholder={isFr ? 'Écrire à l’équipe BEN-MAT...' : 'Write to the BEN-MAT team...'}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button type="submit" className="px-5 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                      {isFr ? 'Envoyer' : 'Send'}
                    </button>
                  </form>
                </>
              ) : (
                <p className="text-sm text-slate-500">{isFr ? 'Ouvrez une mission pour échanger avec l’équipe.' : 'Open a mission to message the team.'}</p>
              )}
            </div>
          )}

          {tab === 'reviews' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                {isFr ? 'Donner mon avis après mission' : 'Leave Post-Mission Review'}
              </h2>
              {revSent ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isFr ? 'Merci pour votre avis ! Il sera publié après vérification.' : 'Thank you! Your review will be published upon verification.'}</span>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-4 max-w-xl">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isFr ? 'Mission concernée' : 'Mission'}
                    </label>
                    <select
                      value={revMissionId}
                      onChange={(e) => setRevMissionId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">{isFr ? 'Choisir une mission...' : 'Select a mission...'}</option>
                      {missions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.referenceCode} — {m.serviceName} ({m.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isFr ? 'Note (1 à 5)' : 'Rating (1 to 5)'}
                    </label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRevRating(r)}
                          className={`px-3 py-1.5 rounded border text-xs font-semibold ${
                            revRating >= r ? 'bg-[#C9A24D] text-[#0B1D3A] border-[#C9A24D]' : 'bg-white text-slate-500 border-slate-300'
                          }`}
                        >
                          {r} ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isFr ? 'Votre commentaire' : 'Your comment'}
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <label className="flex items-start gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={revConsent}
                      onChange={(e) => setRevConsent(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {isFr
                        ? 'J’autorise BEN-MAT SERVICES à publier mon témoignage vérifié sur le site public.'
                        : 'I authorize BEN-MAT SERVICES to publish my verified testimonial on the public website.'}
                    </span>
                  </label>
                  <button type="submit" className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                    {isFr ? 'Envoyer mon avis' : 'Submit Review'}
                  </button>
                </form>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                  {isFr ? 'Mon profil client' : 'My Client Profile'}
                </h2>
                {profSaved && (
                  <p className="text-xs font-semibold text-emerald-700">
                    {isFr ? 'Profil mis à jour avec succès.' : 'Profile updated successfully.'}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isFr ? 'Nom complet' : 'Full name'}</label>
                    <input
                      type="text"
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp</label>
                    <input
                      type="text"
                      value={profWhatsapp}
                      onChange={(e) => setProfWhatsapp(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isFr ? 'Pays de résidence' : 'Country'}</label>
                    <select value={profCountry} onChange={(e) => setProfCountry(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                      {DIASPORA_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isFr ? 'Fuseau horaire' : 'Timezone'}</label>
                    <select value={profTimezone} onChange={(e) => setProfTimezone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                      {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{isFr ? 'Langue préférée' : 'Preferred language'}</label>
                  <div className="inline-flex gap-2">
                    <button type="button" onClick={() => setLanguage('fr')} className={`px-3 py-1.5 text-xs font-semibold rounded border ${language === 'fr' ? 'bg-[#0B1D3A] text-white' : 'bg-white'}`}>Français</button>
                    <button type="button" onClick={() => setLanguage('en')} className={`px-3 py-1.5 text-xs font-semibold rounded border ${language === 'en' ? 'bg-[#0B1D3A] text-white' : 'bg-white'}`}>English</button>
                  </div>
                </div>
                <button type="submit" className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                  {isFr ? 'Enregistrer mon profil' : 'Save Profile'}
                </button>
              </form>

              {/* Kinshasa Contacts (strictly NO payment access) */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0B1D3A] flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#A67E2E]" />
                      <span>{isFr ? 'Contacts proches à Kinshasa' : 'Kinshasa Family / Local Contacts'}</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {isFr
                        ? 'Associés à votre dossier pour faciliter la coordination terrain. Ces contacts ne disposent jamais d’aucun accès à vos paiements.'
                        : 'Linked to your file for field coordination. These contacts never have access to your payments.'}
                    </p>
                  </div>
                </div>

                {kinContacts.length > 0 && (
                  <div className="space-y-2">
                    {kinContacts.map((kc) => (
                      <div key={kc.id} className="p-3 bg-[#F8F9FB] border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-[#0B1D3A]">{kc.name}</span> ({kc.relationship}) · {kc.phone}
                          {kc.commune ? ` · ${kc.commune}` : ''}
                          <span className="block text-[11px] text-slate-500">Accès paiements : Désactivé (règle de sécurité)</span>
                        </div>
                        <button
                          type="button"
                          aria-label={isFr ? 'Supprimer ce contact' : 'Delete contact'}
                          onClick={async () => {
                            try {
                              await deleteDoc(doc(db, 'users', firebaseUser.uid, 'kinshasaContacts', kc.id));
                            } catch (err) {
                              logFirestoreError(err, OperationType.DELETE, `users/${firebaseUser.uid}/kinshasaContacts/${kc.id}`);
                              setPortalError(isFr ? 'Impossible de supprimer ce contact.' : 'Unable to delete this contact.');
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddKinContact} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                  <input type="text" required value={kcName} onChange={(e) => setKcName(e.target.value)} placeholder={isFr ? 'Nom complet' : 'Full name'} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <input type="text" required value={kcRel} onChange={(e) => setKcRel(e.target.value)} placeholder={isFr ? 'Lien (ex. Frère)' : 'Relation'} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <input type="text" required value={kcPhone} onChange={(e) => setKcPhone(e.target.value)} placeholder="+243 ..." className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <div className="flex gap-2">
                    <input type="text" value={kcCommune} onChange={(e) => setKcCommune(e.target.value)} placeholder="Commune" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                    <button type="submit" className="px-3 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg shrink-0 inline-flex items-center">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Quote Acceptance Modal */}
      {acceptingQuote && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#0B1D3A]">
              {isFr ? `Valider le devis ${acceptingQuote.quoteNumber}` : `Approve Quote ${acceptingQuote.quoteNumber}`}
            </h3>
            <p className="text-xs text-slate-600">
              {isFr
                ? `Total estimé : $${acceptingQuote.totalUsd.toFixed(2)} USD — Acompte immédiat : $${acceptingQuote.depositUsd.toFixed(2)} USD.`
                : `Estimated total: $${acceptingQuote.totalUsd.toFixed(2)} USD — Deposit due now: $${acceptingQuote.depositUsd.toFixed(2)} USD.`}
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isFr ? 'Signature électronique (tapez votre nom complet)' : 'Electronic signature (full name)'}
              </label>
              <input
                type="text"
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={termsChecked} onChange={(e) => setTermsChecked(e.target.checked)} className="mt-0.5" />
              <span>
                {isFr
                  ? 'J’accepte le devis et les Conditions Générales de Vente BEN-MAT SERVICES.'
                  : 'I accept the quote and BEN-MAT SERVICES Terms & Conditions.'}
              </span>
            </label>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAcceptingQuote(null)} className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg">
                {isFr ? 'Fermer' : 'Close'}
              </button>
              <button type="button" onClick={() => handleConfirmQuote('refused')} className="px-3 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg">
                {isFr ? 'Refuser' : 'Decline'}
              </button>
              <button
                type="button"
                disabled={!termsChecked || signatureName.trim().length < 2}
                onClick={() => handleConfirmQuote('accepted')}
                className="px-4 py-2 text-xs font-semibold bg-[#0B1D3A] text-white rounded-lg disabled:opacity-50"
              >
                {isFr ? 'Signer et payer l’acompte' : 'Sign & Pay Deposit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payContext && (
        <PaymentModal
          open={Boolean(payContext)}
          onClose={() => setPayContext(null)}
          amountUsd={payContext.amountUsd}
          feesPortionUsd={payContext.feesUsd}
          provisionPortionUsd={payContext.provisionUsd}
          paymentType={payContext.type}
          description={payContext.description}
          quoteId={payContext.quoteId}
          missionId={payContext.missionId}
          subscriptionId={payContext.subscriptionId}
          onSuccess={async (payment) => {
            if (payment.status !== 'confirmed') return;
            try {
              if (payment.type === 'subscription' && payment.subscriptionId) {
                await updateDoc(doc(db, 'subscriptions', payment.subscriptionId), {
                  status: 'active',
                  lastPaymentId: payment.id,
                  updatedAt: serverTimestamp(),
                });
              } else if (payment.type === 'balance' && payment.missionId) {
                await updateDoc(doc(db, 'missions', payment.missionId), {
                  status: 'Terminée',
                  balancePaid: true,
                  balancePaymentId: payment.id,
                  updatedAt: serverTimestamp(),
                });
              }
            } catch (err) {
              logFirestoreError(err, OperationType.UPDATE, payment.type === 'subscription' ? 'subscriptions' : 'missions');
              setPortalError(isFr ? 'Paiement validé, mise à jour différée du dossier.' : 'Payment verified; dossier status refresh deferred.');
            }
          }}
        />
      )}
    </div>
  );
}

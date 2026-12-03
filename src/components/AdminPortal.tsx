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
  Activity,
  BarChart3,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Inbox,
  Lock,
  LogOut,
  MapPin,
  Receipt,
  Settings,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { DEFAULT_INTERNAL_PRICING, SERVICE_CATEGORIES } from '../data/catalog';
import { db, logFirestoreError, OperationType } from '../lib/firebase';
import type {
  AuditLogRecord,
  CmsArticle,
  CmsFaq,
  ContactMessageRecord,
  InternalPricingItem,
  MissionEvidence,
  MissionExpense,
  MissionMessage,
  MissionRecord,
  MissionReport,
  MissionStatus,
  MissionVisit,
  NotificationRecord,
  PaymentRecord,
  PublicSettings,
  QuoteRecord,
  RequestStatus,
  ReviewRecord,
  ServiceRequestRecord,
  StaffRoleRecord,
  UserProfile,
} from '../types';
import { compressImageFile, formatTimestamp } from '../utils/imageCompress';
import { downloadMissionReportPdf, downloadQuotePdf, downloadReceiptPdf } from '../utils/pdfGenerator';
import { isSafeHttpUrl, isSafeMediaUrl, isValidEmail } from '../utils/urlSafety';

type AdminTab =
  | 'dashboard'
  | 'notifications'
  | 'requests'
  | 'quotes'
  | 'missions'
  | 'field_proofs'
  | 'reports'
  | 'payments'
  | 'clients'
  | 'cms'
  | 'audit_roles';

const ALL_REQUEST_STATUSES: RequestStatus[] = [
  'Nouvelle demande',
  'En analyse',
  'Devis en préparation',
  'Devis envoyé',
  'Devis accepté',
  'Devis refusé',
  "En attente d'acompte",
  'Mission ouverte',
  'En cours',
  'En attente de solde',
  'Terminée',
  'Annulée',
];

const ALL_MISSION_STATUSES: MissionStatus[] = [
  'Mission ouverte',
  'En cours',
  'En attente de solde',
  'Terminée',
  'Annulée',
];

export function AdminPortal() {
  const { language, firebaseUser, userProfile, effectiveRole, settings, logout } = useApp();
  const isFr = language === 'fr';

  const isAdmin = effectiveRole === 'admin';
  const isOpsManager = effectiveRole === 'operations_manager';
  const canValidateReportsAndExpenses = isAdmin || isOpsManager;

  const [tab, setTab] = useState<AdminTab>(isAdmin ? 'dashboard' : 'requests');
  const [periodFilter, setPeriodFilter] = useState<'all' | '30d' | '7d'>('30d');

  // Core collections
  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [clients, setClients] = useState<UserProfile[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [internalPricing, setInternalPricing] = useState<InternalPricingItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [staffRoles, setStaffRoles] = useState<StaffRoleRecord[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessageRecord[]>([]);
  const [articles, setArticles] = useState<CmsArticle[]>([]);
  const [faqs, setFaqs] = useState<CmsFaq[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  // Notification filters
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<'all' | 'request' | 'question' | 'transaction' | 'mission'>('all');
  const [notifUnreadOnly, setNotifUnreadOnly] = useState(false);

  // Request filters
  const [reqSearch, setReqSearch] = useState('');
  const [reqCatFilter, setReqCatFilter] = useState('all');
  const [reqUrgencyFilter, setReqUrgencyFilter] = useState<'all' | 'normal' | 'urgent_48h'>('all');

  // Quote builder
  const [quoteReqId, setQuoteReqId] = useState('');
  const [quoteScope, setQuoteScope] = useState('');
  const [quoteFees, setQuoteFees] = useState(150);
  const [quoteProvision, setQuoteProvision] = useState(0);
  const [quoteOptions, setQuoteOptions] = useState(0);
  const [quoteOptionsLabel, setQuoteOptionsLabel] = useState('');
  const [quoteUrgencyFee, setQuoteUrgencyFee] = useState(0);
  const [quoteDepositPct, setQuoteDepositPct] = useState(50);

  // Active mission management
  const [selectedMissionId, setSelectedMissionId] = useState('');
  const [visits, setVisits] = useState<MissionVisit[]>([]);
  const [evidences, setEvidences] = useState<MissionEvidence[]>([]);
  const [expenses, setExpenses] = useState<MissionExpense[]>([]);
  const [reports, setReports] = useState<MissionReport[]>([]);
  const [messages, setMessages] = useState<MissionMessage[]>([]);
  const [msgDraft, setMsgDraft] = useState('');

  // Visit & Proof forms
  const [visitTitle, setVisitTitle] = useState('');
  const [visitDate, setVisitDate] = useState(new Date().toISOString().slice(0, 10));
  const [visitSummary, setVisitSummary] = useState('');

  const [evType, setEvType] = useState<MissionEvidence['type']>('photo');
  const [evTitle, setEvTitle] = useState('');
  const [evNotes, setEvNotes] = useState('');
  const [evMediaUrl, setEvMediaUrl] = useState('');
  const [evLocation, setEvLocation] = useState('');
  const [evBusy, setEvBusy] = useState(false);

  // Expense form
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState(0);
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expReceiptUrl, setExpReceiptUrl] = useState('');

  // Report form
  const [repTitle, setRepTitle] = useState('');
  const [repDate, setRepDate] = useState(new Date().toISOString().slice(0, 10));
  const [repOps, setRepOps] = useState('');
  const [repObs, setRepObs] = useState('');
  const [repConc, setRepConc] = useState('');

  // Payments filter
  const [payMethodFilter, setPayMethodFilter] = useState('all');

  // Client internal note
  const [selectedClientUid, setSelectedClientUid] = useState('');
  const [clientNoteText, setClientNoteText] = useState('');

  // CMS form
  const [cmsDraft, setCmsDraft] = useState<PublicSettings>(settings);
  const [cmsSaved, setCmsSaved] = useState(false);
  const [newArtTitleFr, setNewArtTitleFr] = useState('');
  const [newArtTitleEn, setNewArtTitleEn] = useState('');
  const [newArtTopic, setNewArtTopic] = useState<CmsArticle['topic']>('land');
  const [newArtBodyFr, setNewArtBodyFr] = useState('');
  const [newArtVideo, setNewArtVideo] = useState('');

  const [newFaqQFr, setNewFaqQFr] = useState('');
  const [newFaqAFr, setNewFaqAFr] = useState('');
  const [newFaqCat, setNewFaqCat] = useState<CmsFaq['category']>('missions');

  // Staff role form
  const [roleUid, setRoleUid] = useState('');
  const [roleEmail, setRoleEmail] = useState('');
  const [roleName, setRoleName] = useState('');
  const [roleType, setRoleType] = useState<'coordinator' | 'operations_manager' | 'admin'>('coordinator');

  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  useEffect(() => {
    setCmsDraft(settings);
  }, [settings]);

  const logAudit = async (action: string, entityType: string, entityId: string, summary: string) => {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'auditLogs'), {
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || 'staff@benmat',
        actorRole: effectiveRole,
        action,
        entityType,
        entityId,
        summary: summary.slice(0, 480),
        createdAt: serverTimestamp(),
      });
    } catch {
      // ignore non-blocking audit log error
    }
  };

  useEffect(() => {
    if (!firebaseUser) return;

    const onListError = (path: string) => (err: unknown) => {
      logFirestoreError(err, OperationType.LIST, path);
      setErrorBanner(`Accès ou synchronisation impossible sur "${path}".`);
    };

    const uReq = onSnapshot(
      collection(db, 'requests'),
      (s) => setRequests(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceRequestRecord, 'id'>) }))),
      onListError('requests')
    );
    const uQuotes = onSnapshot(
      collection(db, 'quotes'),
      (s) => setQuotes(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuoteRecord, 'id'>) }))),
      onListError('quotes')
    );
    const uMissions = onSnapshot(
      collection(db, 'missions'),
      (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionRecord, 'id'>) }));
        setMissions(list);
        if (list.length > 0) {
          setSelectedMissionId((prev) => (prev && list.some((m) => m.id === prev) ? prev : list[0].id));
        }
      },
      onListError('missions')
    );
    const uClients = onSnapshot(
      collection(db, 'users'),
      (s) => setClients(s.docs.map((d) => d.data() as UserProfile)),
      onListError('users')
    );
    const uReviews = onSnapshot(
      collection(db, 'reviews'),
      (s) => setReviews(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }))),
      onListError('reviews')
    );
    const uContacts = onSnapshot(
      collection(db, 'contactMessages'),
      (s) => setContactMessages(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessageRecord, 'id'>) }))),
      onListError('contactMessages')
    );
    const uArticles = onSnapshot(
      collection(db, 'cmsArticles'),
      (s) => setArticles(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsArticle, 'id'>) }))),
      () => {}
    );
    const uFaqs = onSnapshot(
      collection(db, 'cmsFaqs'),
      (s) => setFaqs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsFaq, 'id'>) }))),
      () => {}
    );

    const notifQuery = isAdmin
      ? collection(db, 'notifications')
      : query(collection(db, 'notifications'), where('audience', '==', 'team'));

    const uNotifs = onSnapshot(
      notifQuery,
      (s) => {
        const loaded = s.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
          .filter((n) => {
            if (!isAdmin) return n.audience === 'team';
            return (
              n.audience === 'admin' ||
              n.audience === 'team' ||
              (!n.audience && n.recipientEmail?.toLowerCase() === 'moiseomari1008@gmail.com')
            );
          });
        loaded.sort((a, b) => {
          const sa =
            typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt
              ? Number((a.createdAt as { seconds: number }).seconds)
              : 0;
          const sb =
            typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt
              ? Number((b.createdAt as { seconds: number }).seconds)
              : 0;
          return sb - sa;
        });
        setNotifications(loaded);
      },
      onListError('notifications')
    );

    // Strictly Admin-only collections
    let uPay = () => {};
    let uPrice = () => {};
    let uAudit = () => {};
    let uStaff = () => {};
    if (isAdmin) {
      uPay = onSnapshot(
        collection(db, 'payments'),
        (s) => setPayments(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))),
        onListError('payments')
      );
      uPrice = onSnapshot(
        collection(db, 'internalPricing'),
        (s) => setInternalPricing(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InternalPricingItem, 'id'>) }))),
        onListError('internalPricing')
      );
      uAudit = onSnapshot(
        query(collection(db, 'auditLogs')),
        (s) => setAuditLogs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }))),
        onListError('auditLogs')
      );
      uStaff = onSnapshot(
        collection(db, 'staffRoles'),
        (s) => setStaffRoles(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffRoleRecord, 'id'>) }))),
        onListError('staffRoles')
      );
    }

    return () => {
      uReq();
      uQuotes();
      uMissions();
      uClients();
      uReviews();
      uContacts();
      uArticles();
      uFaqs();
      uNotifs();
      uPay();
      uPrice();
      uAudit();
      uStaff();
    };
  }, [firebaseUser, isAdmin]);

  // Mission subcollections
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

  if (!firebaseUser) return null;

  const activeMission = missions.find((m) => m.id === selectedMissionId) || missions[0];

  const notifyBanner = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(''), 4000);
  };

  // Filtered requests
  const filteredRequests = requests.filter((r) => {
    const matchCat = reqCatFilter === 'all' || r.categoryId === reqCatFilter;
    const matchUrg = reqUrgencyFilter === 'all' || r.urgency === reqUrgencyFilter;
    const q = reqSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      `${r.referenceCode} ${r.clientName} ${r.serviceName} ${r.location} ${r.clientEmail}`
        .toLowerCase()
        .includes(q);
    return matchCat && matchUrg && matchQ;
  });

  // Initialize internal pricing grid if empty (Admin only)
  const handleInitInternalPricing = async () => {
    if (!isAdmin) return;
    try {
      await Promise.all(
        DEFAULT_INTERNAL_PRICING.map((item) =>
          setDoc(doc(db, 'internalPricing', item.serviceId), {
            ...item,
            updatedAt: serverTimestamp(),
          })
        )
      );
      await logAudit('INIT_PRICING', 'internalPricing', 'all', 'Initialisation de la grille tarifaire interne des 33 services');
      notifyBanner('Grille tarifaire interne initialisée (33 services).');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, 'internalPricing');
      setErrorBanner('Impossible d’initialiser la grille tarifaire interne.');
    }
  };

  const handleSavePricingRow = async (item: InternalPricingItem) => {
    const baseFeeUsd = Number.isFinite(item.baseFeeUsd) && item.baseFeeUsd >= 0 ? item.baseFeeUsd : 0;
    const suggestedProvisionUsd =
      Number.isFinite(item.suggestedProvisionUsd) && item.suggestedProvisionUsd >= 0
        ? item.suggestedProvisionUsd
        : 0;
    const urgencySurchargeUsd =
      Number.isFinite(item.urgencySurchargeUsd) && item.urgencySurchargeUsd >= 0
        ? item.urgencySurchargeUsd
        : 0;
    const rawPct = Number.isFinite(item.defaultDepositPercent) ? item.defaultDepositPercent : 50;
    const defaultDepositPercent = Math.min(100, Math.max(10, rawPct));
    try {
      await setDoc(doc(db, 'internalPricing', item.serviceId), {
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        category: item.category || '',
        baseFeeUsd,
        suggestedProvisionUsd,
        urgencySurchargeUsd,
        defaultDepositPercent,
        notes: item.notes || '',
        updatedAt: serverTimestamp(),
      });
      await logAudit('UPDATE_PRICING', 'internalPricing', item.serviceId, `Mise à jour tarif interne : ${item.serviceName}`);
      notifyBanner(`Tarif interne mis à jour pour ${item.serviceName}.`);
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `internalPricing/${item.serviceId}`);
      setErrorBanner(`Impossible de sauvegarder le tarif pour ${item.serviceName}.`);
    }
  };

  // Create & Send Quote in 1 click
  const handleSendQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !quoteReqId) return;
    const req = requests.find((r) => r.id === quoteReqId);
    if (!req) return;

    const fees = Number.isFinite(quoteFees) && quoteFees >= 0 ? quoteFees : 0;
    const prov = Number.isFinite(quoteProvision) && quoteProvision >= 0 ? quoteProvision : 0;
    const opts = Number.isFinite(quoteOptions) && quoteOptions >= 0 ? quoteOptions : 0;
    const urg = Number.isFinite(quoteUrgencyFee) && quoteUrgencyFee >= 0 ? quoteUrgencyFee : 0;
    const pct = Math.min(100, Math.max(10, Number.isFinite(quoteDepositPct) ? quoteDepositPct : 50));

    const totalUsd = Math.round((fees + prov + opts + urg) * 100) / 100;
    const depositUsd = Math.round(((totalUsd * pct) / 100) * 100) / 100;
    const balanceUsd = Math.max(0, Math.round((totalUsd - depositUsd) * 100) / 100);
    const quoteNumber = `DEV-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const quoteId = `quote_${Date.now()}`;

    const cleanScope = (quoteScope.trim() || req.description.trim()).slice(0, 2000);
    if (cleanScope.length < 5) {
      setErrorBanner('Le périmètre du devis doit contenir au moins 5 caractères.');
      return;
    }

    try {
      await setDoc(doc(db, 'quotes', quoteId), {
        quoteNumber,
        requestId: req.id,
        requestReference: req.referenceCode,
        clientUid: req.clientUid || '',
        clientEmail: req.clientEmail.trim().toLowerCase(),
        clientName: req.clientName,
        serviceName: req.serviceName,
        scopeSummary: cleanScope,
        feesUsd: fees,
        provisionUsd: prov,
        optionsUsd: opts,
        optionsLabel: quoteOptionsLabel.trim() || 'Aucune',
        urgencyFeeUsd: urg,
        totalUsd,
        depositUsd,
        balanceUsd,
        status: 'sent',
        termsAccepted: false,
        signatureName: '',
        acceptedAt: '',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'requests', req.id), {
        status: 'Devis envoyé',
        updatedAt: serverTimestamp(),
      });

      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          audience: 'client',
          recipientUid: req.clientUid || '',
          recipientEmail: req.clientEmail.toLowerCase(),
          type: 'quote_sent',
          category: 'transaction',
          relatedEntityId: quoteId,
          relatedTab: 'requests',
          title: `Nouveau devis ${quoteNumber}`.slice(0, 175),
          body: `Votre devis pour "${req.serviceName}" (${totalUsd.toFixed(2)} USD) est disponible dans votre Espace Client.`.slice(0, 480),
          read: false,
          createdAt: serverTimestamp(),
        }),
        addDoc(collection(db, 'notifications'), {
          audience: 'admin',
          recipientUid: '',
          recipientEmail: 'moiseomari1008@gmail.com',
          type: 'quote_sent',
          category: 'transaction',
          relatedEntityId: quoteId,
          relatedTab: 'quotes',
          title: `Devis envoyé : ${quoteNumber} ($${totalUsd.toFixed(2)})`.slice(0, 175),
          body: `Client : ${req.clientName} (${req.clientEmail}) · Acompte $${depositUsd.toFixed(2)} USD`.slice(0, 480),
          read: false,
          createdAt: serverTimestamp(),
        }),
      ]).catch(() => {});

      const idToken = await firebaseUser.getIdToken().catch(() => '');
      await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          eventType: 'quote_sent',
          recipientEmail: req.clientEmail,
          subject: `BEN-MAT SERVICES — Devis ${quoteNumber} disponible`,
          body: `Bonjour ${req.clientName},\n\nVotre devis ${quoteNumber} pour "${req.serviceName}" est prêt (${totalUsd.toFixed(2)} USD, acompte ${depositUsd.toFixed(2)} USD). Connectez-vous à votre Espace Client pour l’accepter et procéder au règlement.`,
        }),
      }).catch(() => {});

      await logAudit('SEND_QUOTE', 'quotes', quoteId, `Devis ${quoteNumber} envoyé à ${req.clientEmail} ($${totalUsd})`);
      setQuoteReqId('');
      setQuoteScope('');
      notifyBanner(`Devis ${quoteNumber} envoyé en un clic à ${req.clientName}.`);
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `quotes/${quoteId}`);
      setErrorBanner('Impossible d’envoyer ce devis. Vérifiez les montants et permissions.');
    }
  };

  // Open Mission from Quote
  const handleCreateMissionFromQuote = async (q: QuoteRecord) => {
    if (!isAdmin) return;
    const missionId = `mis_${Date.now()}`;
    const referenceCode = `MIS-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const req = requests.find((r) => r.id === q.requestId);

    try {
      await setDoc(doc(db, 'missions', missionId), {
        referenceCode,
        requestId: q.requestId,
        quoteId: q.id,
        clientUid: q.clientUid || '',
        clientEmail: q.clientEmail.trim().toLowerCase(),
        clientName: q.clientName,
        serviceName: q.serviceName,
        category: req?.categoryId || '',
        location: req?.location || 'Kinshasa, RDC',
        description: q.scopeSummary,
        assignedToUid: firebaseUser.uid,
        assignedToName: userProfile?.displayName || 'Équipe BEN-MAT Kinshasa',
        status: 'Mission ouverte',
        nextVisitDate: '',
        provisionTotalUsd: q.provisionUsd,
        provisionSpentUsd: 0,
        feesUsd: q.feesUsd,
        balanceUsd: q.balanceUsd,
        depositPaid: true,
        balancePaid: q.balanceUsd === 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (q.requestId) {
        await updateDoc(doc(db, 'requests', q.requestId), {
          status: 'Mission ouverte',
          updatedAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, 'notifications'), {
        audience: 'client',
        recipientUid: q.clientUid || '',
        recipientEmail: q.clientEmail.trim().toLowerCase(),
        type: 'mission_message',
        category: 'mission',
        relatedEntityId: missionId,
        relatedTab: 'missions',
        title: `Mission ouverte (${referenceCode})`.slice(0, 175),
        body: `Votre mission "${q.serviceName}" est maintenant ouverte dans votre Espace Client.`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});

      await logAudit('OPEN_MISSION', 'missions', missionId, `Mission ${referenceCode} ouverte depuis devis ${q.quoteNumber}`);
      setSelectedMissionId(missionId);
      setTab('missions');
      notifyBanner(`Mission ${referenceCode} ouverte.`);
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `missions/${missionId}`);
      setErrorBanner('Impossible d’ouvrir la mission depuis ce devis.');
    }
  };

  // Capture GPS location ONLY if authorized by user device (never fabricated!)
  const handleDetectRealGps = () => {
    if (!navigator.geolocation) {
      notifyBanner('Géolocalisation non prise en charge par ce navigateur.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setEvLocation(`GPS réel : ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      },
      () => {
        notifyBanner('Autorisation GPS refusée ou indisponible. Saisissez le lieu manuellement.');
      }
    );
  };

  const handleUploadProofPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvBusy(true);
    try {
      const compressed = await compressImageFile(file, 960, 0.72);
      setEvMediaUrl(compressed);
    } catch {
      setErrorBanner('Impossible de compresser ou lire cette image.');
    } finally {
      setEvBusy(false);
    }
  };

  const handleAddEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMission || evTitle.trim().length < 2) {
      setErrorBanner('Le titre de la preuve doit contenir au moins 2 caractères.');
      return;
    }
    if (evType === 'video' && evMediaUrl.trim() && !isSafeHttpUrl(evMediaUrl)) {
      setErrorBanner('URL vidéo invalide (http:// ou https:// requis).');
      return;
    }
    try {
      await addDoc(collection(db, 'missions', activeMission.id, 'evidences'), {
        type: evType,
        title: evTitle.trim(),
        notes: evNotes.trim(),
        mediaDataUrl: evMediaUrl.trim(),
        capturedAt: new Date().toLocaleString('fr-FR'),
        locationLabel: evLocation.trim(),
        createdByUid: firebaseUser.uid,
        createdByName: userProfile?.displayName || firebaseUser.email || 'Équipe',
        createdAt: serverTimestamp(),
      });
      await logAudit('ADD_EVIDENCE', 'evidences', activeMission.id, `Preuve terrain (${evType}) ajoutée sur ${activeMission.referenceCode}`);
      setEvTitle('');
      setEvNotes('');
      setEvMediaUrl('');
      setEvLocation('');
      notifyBanner('Preuve terrain publiée dans le dossier client.');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `missions/${activeMission.id}/evidences`);
      setErrorBanner('Impossible de publier cette preuve terrain.');
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!activeMission || expTitle.trim().length < 2 || !Number.isFinite(amt) || amt <= 0) {
      setErrorBanner('Renseignez un libellé (2 caractères min.) et un montant positif valide.');
      return;
    }
    try {
      await addDoc(collection(db, 'missions', activeMission.id, 'expenses'), {
        title: expTitle.trim(),
        category: 'Dépense terrain',
        amountUsd: amt,
        receiptDataUrl: expReceiptUrl,
        expenseDate: expDate,
        validated: canValidateReportsAndExpenses,
        validatedByName: canValidateReportsAndExpenses ? userProfile?.displayName || firebaseUser.email || '' : '',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'missions', activeMission.id), {
        provisionSpentUsd: Number(activeMission.provisionSpentUsd) + amt,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          audience: 'client',
          recipientUid: activeMission.clientUid || '',
          recipientEmail: activeMission.clientEmail.toLowerCase(),
          type: 'expense_added',
          category: 'transaction',
          relatedEntityId: activeMission.id,
          relatedTab: 'provisions',
          title: `Dépense enregistrée (${activeMission.referenceCode})`.slice(0, 175),
          body: `${expTitle.trim()} — $${amt.toFixed(2)} USD imputé sur votre provision.`.slice(0, 480),
          read: false,
          createdAt: serverTimestamp(),
        }),
        addDoc(collection(db, 'notifications'), {
          audience: 'admin',
          recipientUid: '',
          recipientEmail: 'moiseomari1008@gmail.com',
          type: 'expense_added',
          category: 'transaction',
          relatedEntityId: activeMission.id,
          relatedTab: 'field_proofs',
          title: `Dépense provision : $${amt.toFixed(2)} (${activeMission.referenceCode})`.slice(0, 175),
          body: `${expTitle.trim()} — saisie par ${userProfile?.displayName || firebaseUser.email}`.slice(0, 480),
          read: false,
          createdAt: serverTimestamp(),
        }),
      ]).catch(() => {});
      await logAudit('ADD_EXPENSE', 'expenses', activeMission.id, `Dépense $${amt} ajoutée sur ${activeMission.referenceCode}`);
      setExpTitle('');
      setExpAmount(0);
      setExpReceiptUrl('');
      notifyBanner('Dépense ajoutée sur la provision.');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `missions/${activeMission.id}/expenses`);
      setErrorBanner('Impossible d’enregistrer cette dépense.');
    }
  };

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMission || repTitle.trim().length < 2 || repOps.trim().length < 5) {
      setErrorBanner('Le titre (min 2 car.) et le résumé des opérations (min 5 car.) sont obligatoires.');
      return;
    }
    try {
      await addDoc(collection(db, 'missions', activeMission.id, 'reports'), {
        title: repTitle.trim(),
        visitDate: repDate,
        operationsSummary: repOps.trim(),
        observations: repObs.trim(),
        conclusion: repConc.trim(),
        authorName: userProfile?.displayName || firebaseUser.email || 'Équipe BEN-MAT',
        validated: canValidateReportsAndExpenses,
        validatedByName: canValidateReportsAndExpenses ? userProfile?.displayName || firebaseUser.email || '' : '',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        audience: 'client',
        recipientUid: activeMission.clientUid || '',
        recipientEmail: activeMission.clientEmail.toLowerCase(),
        type: 'report_available',
        category: 'mission',
        relatedEntityId: activeMission.id,
        relatedTab: 'missions',
        title: `Nouveau rapport PDF (${activeMission.referenceCode})`.slice(0, 175),
        body: `Le rapport "${repTitle.trim()}" est disponible au téléchargement.`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      await logAudit('CREATE_REPORT', 'reports', activeMission.id, `Rapport "${repTitle.trim()}" créé sur ${activeMission.referenceCode}`);
      setRepTitle('');
      setRepOps('');
      setRepObs('');
      setRepConc('');
      notifyBanner('Rapport enregistré et notifié au client.');
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `missions/${activeMission.id}/reports`);
      setErrorBanner('Impossible d’enregistrer ce rapport.');
    }
  };

  const handleConfirmWirePayment = async (p: PaymentRecord) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'payments', p.id), {
        status: 'confirmed',
        confirmedByUid: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          audience: 'client',
          recipientUid: p.clientUid,
          recipientEmail: p.clientEmail.toLowerCase(),
          type: 'payment_received',
          category: 'transaction',
          relatedEntityId: p.id,
          relatedTab: 'payments',
          title: `Virement confirmé (${p.receiptNumber})`.slice(0, 175),
          body: `Votre virement de $${p.amountUsd.toFixed(2)} USD a été validé.`.slice(0, 480),
          read: false,
          createdAt: serverTimestamp(),
        }),
        addDoc(collection(db, 'notifications'), {
          audience: 'admin',
          recipientUid: '',
          recipientEmail: 'moiseomari1008@gmail.com',
          type: 'payment_received',
          category: 'transaction',
          relatedEntityId: p.id,
          relatedTab: 'payments',
          title: `Virement validé : ${p.receiptNumber} ($${p.amountUsd.toFixed(2)})`.slice(0, 175),
          body: `Encaissement confirmé pour ${p.clientName} (${p.clientEmail}).`.slice(0, 480),
          read: false,
          createdAt: serverTimestamp(),
        }),
      ]).catch(() => {});
      await logAudit('CONFIRM_WIRE', 'payments', p.id, `Virement ${p.receiptNumber} confirmé ($${p.amountUsd})`);
      notifyBanner(`Virement ${p.receiptNumber} confirmé.`);
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `payments/${p.id}`);
      setErrorBanner(`Impossible de confirmer le virement ${p.receiptNumber}.`);
    }
  };

  const handleSaveCmsSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const essPrice = Number(cmsDraft.essentielPriceUsd);
    const rate = Number(cmsDraft.usdToCdfRate);
    try {
      await setDoc(doc(db, 'publicSettings', 'main'), {
        ...cmsDraft,
        essentielPriceUsd: Number.isFinite(essPrice) && essPrice >= 0 ? essPrice : 50,
        usdToCdfRate: Number.isFinite(rate) && rate > 0 ? rate : 2850,
        updatedAt: serverTimestamp(),
      });
      await logAudit('UPDATE_CMS', 'publicSettings', 'main', 'Mise à jour des contenus publics et paramètres CMS');
      setCmsSaved(true);
      setTimeout(() => setCmsSaved(false), 3000);
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, 'publicSettings/main');
      setErrorBanner('Impossible de publier les paramètres CMS.');
    }
  };

  const handleUploadCmsImage = async (
    field: 'logoDataUrl' | 'teamPhotoEuropeUrl' | 'teamPhotoKinshasaUrl' | 'officePhotoUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.72);
      setCmsDraft((prev) => ({ ...prev, [field]: compressed }));
    } catch {
      setErrorBanner('Impossible de compresser l’image sélectionnée.');
    }
  };

  // Dashboard metrics filtered by period
  const cutoffMs =
    periodFilter === '7d'
      ? Date.now() - 7 * 86400000
      : periodFilter === '30d'
      ? Date.now() - 30 * 86400000
      : 0;

  const isInPeriod = (ts: unknown) => {
    if (!cutoffMs || !ts || typeof ts !== 'object' || !('seconds' in ts)) return true;
    return Number((ts as { seconds: number }).seconds) * 1000 >= cutoffMs;
  };

  const confirmedPayments = payments.filter((p) => p.status === 'confirmed' && isInPeriod(p.createdAt));
  const totalRevenueUsd = confirmedPayments.reduce((acc, p) => acc + p.amountUsd, 0);
  const totalFeesCollected = confirmedPayments.reduce((acc, p) => acc + p.feesPortionUsd, 0);
  const totalProvisionsHeld = confirmedPayments.reduce((acc, p) => acc + p.provisionPortionUsd, 0);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const unreadRequestCount = notifications.filter((n) => !n.read && n.category === 'request').length;
  const unreadQuestionCount = notifications.filter((n) => !n.read && n.category === 'question').length;
  const unreadTransactionCount = notifications.filter((n) => !n.read && n.category === 'transaction').length;

  const filteredNotifications = notifications.filter((n) => {
    if (notifUnreadOnly && n.read) return false;
    if (notifCategoryFilter !== 'all' && n.category !== notifCategoryFilter) return false;
    return true;
  });

  const handleMarkNotifRead = async (n: NotificationRecord) => {
    if (n.read) return;
    try {
      await updateDoc(doc(db, 'notifications', n.id), { read: true });
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, `notifications/${n.id}`);
      setErrorBanner('Impossible de mettre à jour la notification.');
    }
  };

  const handleMarkAllNotifsRead = async () => {
    const unread = filteredNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      await Promise.all(unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true })));
      notifyBanner(`${unread.length} notification(s) marquée(s) comme lue(s).`);
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, 'notifications');
      setErrorBanner('Impossible de marquer toutes les notifications comme lues.');
    }
  };

  const handleOpenNotifTarget = async (n: NotificationRecord) => {
    if (!n.read) {
      await updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {});
    }
    const target = n.relatedTab as AdminTab | undefined;
    if (target && (target !== 'quotes' || isAdmin) && (target !== 'payments' || isAdmin)) {
      if (target === 'missions' && n.relatedEntityId && missions.some((m) => m.id === n.relatedEntityId)) {
        setSelectedMissionId(n.relatedEntityId);
      }
      setTab(target);
      return;
    }
    if (n.category === 'request') setTab('requests');
    else if (n.category === 'question') setTab(n.type === 'mission_message' ? 'missions' : 'clients');
    else if (n.category === 'transaction' && isAdmin) setTab(n.type.startsWith('quote_') ? 'quotes' : 'payments');
    else if (n.category === 'mission') setTab('missions');
  };

  const navTabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
    badge?: number;
  }> = [
    { id: 'dashboard', label: isFr ? 'Tableau de bord' : 'Dashboard', icon: BarChart3, visible: isAdmin },
    { id: 'notifications', label: isFr ? 'Notifications' : 'Notifications', icon: Bell, visible: true, badge: unreadNotifCount },
    { id: 'requests', label: isFr ? 'Demandes' : 'Requests', icon: Inbox, visible: true },
    { id: 'quotes', label: isFr ? 'Devis & Grille interne' : 'Quotes & Pricing', icon: FileSpreadsheet, visible: isAdmin },
    { id: 'missions', label: isFr ? 'Missions & Visites' : 'Missions & Visits', icon: FolderKanban, visible: true },
    { id: 'field_proofs', label: isFr ? 'Preuves terrain (Mobile)' : 'Field Proofs (Mobile)', icon: Camera, visible: true },
    { id: 'reports', label: isFr ? 'Rapports PDF' : 'PDF Reports', icon: FileText, visible: true },
    { id: 'payments', label: isFr ? 'Paiements & Provisions' : 'Payments & Provisions', icon: CreditCard, visible: isAdmin },
    { id: 'clients', label: isFr ? 'Clients & Avis' : 'Clients & Reviews', icon: Users, visible: true },
    { id: 'cms', label: isFr ? 'Contenus CMS' : 'CMS Content', icon: Settings, visible: isAdmin },
    { id: 'audit_roles', label: isFr ? 'Rôles & Audit' : 'Roles & Audit', icon: Activity, visible: isAdmin },
  ];

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar */}
        <aside className="lg:w-64 shrink-0">
          <div className="bg-[#0B1D3A] text-white rounded-xl p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C9A24D]">
              <Shield className="w-4 h-4" />
              <span>BACK-OFFICE BEN-MAT</span>
            </div>
            <p className="text-sm font-bold mt-2 truncate">{userProfile?.displayName || firebaseUser.email}</p>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Rôle : {effectiveRole === 'admin' ? 'Administrateur (Associé)' : effectiveRole === 'operations_manager' ? 'Responsable opérations' : 'Coordonnatrice Kinshasa'}
            </p>

            {!isAdmin && (
              <div className="mt-3 p-2.5 bg-[#142B52] rounded-lg text-[11px] text-slate-300 flex items-start gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#C9A24D] shrink-0 mt-0.5" />
                <span>Accès paiements et grille tarifaire interne restreints aux associés.</span>
              </div>
            )}

            <nav className="mt-5 space-y-1">
              {navTabs
                .filter((t) => t.visible)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors text-left ${
                        tab === item.id ? 'bg-[#C9A24D] text-[#0B1D3A]' : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono-tabular font-bold rounded ${
                            tab === item.id ? 'bg-[#0B1D3A] text-white' : 'bg-[#C9A24D] text-[#0B1D3A]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </nav>

            <button
              type="button"
              onClick={logout}
              className="mt-5 w-full py-2 px-3 border border-white/20 text-xs font-semibold text-slate-200 rounded-lg hover:bg-white/10 inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Déconnexion</span>
            </button>
          </div>
        </aside>

        {/* Workspace */}
        <main className="flex-1 min-w-0 space-y-6">
          {unreadNotifCount > 0 && tab !== 'notifications' && (
            <div className="p-4 bg-[#0B1D3A] text-white border border-[#C9A24D]/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <Bell className="w-4 h-4 text-[#C9A24D] shrink-0" />
                <div>
                  <span className="font-bold">
                    {unreadNotifCount} notification{unreadNotifCount > 1 ? 's' : ''} non lue{unreadNotifCount > 1 ? 's' : ''}
                  </span>
                  <span className="text-slate-300 ml-2">
                    ({unreadRequestCount} demande{unreadRequestCount > 1 ? 's' : ''} · {unreadQuestionCount} question{unreadQuestionCount > 1 ? 's' : ''}
                    {isAdmin ? ` · ${unreadTransactionCount} transaction${unreadTransactionCount > 1 ? 's' : ''}` : ''})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('notifications')}
                className="px-3.5 py-1.5 bg-[#C9A24D] text-[#0B1D3A] text-xs font-semibold rounded-lg shrink-0"
              >
                Ouvrir le centre de notifications
              </button>
            </div>
          )}

          {errorBanner && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs font-semibold text-red-700 flex items-center justify-between gap-2">
              <span>{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner('')} className="underline">
                Fermer
              </button>
            </div>
          )}

          {feedbackBanner && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedbackBanner}</span>
            </div>
          )}

          {/* NOTIFICATIONS MANAGEMENT CENTER */}
          {tab === 'notifications' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
                    Gestion des notifications ({filteredNotifications.length})
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    {isAdmin
                      ? 'Alertes en temps réel sur toutes les demandes, questions clients, messages et transactions.'
                      : 'Alertes opérationnelles sur les demandes clients, questions et échanges de mission.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNotifUnreadOnly((v) => !v)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                      notifUnreadOnly ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Non lues ({unreadNotifCount})
                  </button>
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllNotifsRead}
                      className="px-3.5 py-1.5 bg-[#C9A24D] text-[#0B1D3A] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Tout marquer comme lu</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all' as const, label: 'Toutes', show: true },
                  { id: 'request' as const, label: 'Demandes', show: true },
                  { id: 'question' as const, label: 'Questions & Messages', show: true },
                  { id: 'transaction' as const, label: 'Transactions & Devis', show: isAdmin },
                  { id: 'mission' as const, label: 'Missions & Avis', show: true },
                ]
                  .filter((f) => f.show)
                  .map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setNotifCategoryFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                        notifCategoryFilter === f.id
                          ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#C9A24D]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
              </div>

              {filteredNotifications.length === 0 ? (
                <div className="p-8 text-center border border-slate-200 rounded-xl bg-[#F8F9FB] text-sm text-slate-500">
                  Aucune notification correspondant à ce filtre pour le moment.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredNotifications.map((n) => {
                    const catLabel =
                      n.category === 'request'
                        ? 'Demande'
                        : n.category === 'question'
                        ? 'Question'
                        : n.category === 'transaction'
                        ? 'Transaction'
                        : 'Mission';
                    return (
                      <div
                        key={n.id}
                        className={`p-4 border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          n.read ? 'bg-white border-slate-200' : 'bg-[#F8F9FB] border-[#C9A24D]'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            {!n.read && <span className="w-2 h-2 rounded-full bg-[#A67E2E] inline-block" />}
                            <span className="px-2 py-0.5 rounded bg-[#0B1D3A]/10 text-[#0B1D3A] font-semibold">
                              {catLabel}
                            </span>
                            <span className="font-mono-tabular text-slate-500">
                              {formatTimestamp(n.createdAt, language)}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-[#0B1D3A]">{n.title}</p>
                          <p className="text-xs text-slate-600">{n.body}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenNotifTarget(n)}
                            className="px-3 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                          >
                            <span>Ouvrir</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => handleMarkNotifRead(n)}
                              className="px-3 py-1.5 border border-slate-300 text-xs font-semibold text-[#0B1D3A] rounded-lg hover:bg-slate-50"
                            >
                              Marquer lu
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await deleteDoc(doc(db, 'notifications', n.id));
                                } catch (err) {
                                  logFirestoreError(err, OperationType.DELETE, `notifications/${n.id}`);
                                  setErrorBanner('Impossible de supprimer cette notification.');
                                }
                              }}
                              aria-label="Supprimer la notification"
                              className="p-1.5 text-slate-400 hover:text-red-600 border border-slate-200 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* A. DASHBOARD */}
          {tab === 'dashboard' && isAdmin && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
                  Tableau de bord direction BEN-MAT
                </h1>
                <div className="inline-flex border border-slate-200 bg-white rounded-lg p-1 text-xs">
                  {(['7d', '30d', 'all'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriodFilter(p)}
                      className={`px-3 py-1 rounded font-semibold ${
                        periodFilter === p ? 'bg-[#0B1D3A] text-white' : 'text-slate-600'
                      }`}
                    >
                      {p === '7d' ? '7 jours' : p === '30d' ? '30 jours' : 'Tout'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono-tabular">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <span className="text-xs text-slate-500 block">Demandes (période)</span>
                  <span className="text-2xl font-bold text-[#0B1D3A]">{requests.filter((r) => isInPeriod(r.createdAt)).length}</span>
                  <span className="text-[11px] text-[#A67E2E] block mt-1">
                    {requests.filter((r) => r.status === 'Nouvelle demande').length} en attente
                  </span>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <span className="text-xs text-slate-500 block">Devis envoyés / acceptés</span>
                  <span className="text-2xl font-bold text-[#0B1D3A]">
                    {quotes.filter((q) => q.status === 'sent').length} / {quotes.filter((q) => q.status === 'accepted').length}
                  </span>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <span className="text-xs text-slate-500 block">Encaissements confirmés</span>
                  <span className="text-2xl font-bold text-[#0B1D3A]">${totalRevenueUsd.toFixed(2)}</span>
                  <span className="text-[11px] text-slate-500 block mt-1">
                    Hon. ${totalFeesCollected.toFixed(0)} · Prov. ${totalProvisionsHeld.toFixed(0)}
                  </span>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <span className="text-xs text-slate-500 block">Missions en cours / avis</span>
                  <span className="text-2xl font-bold text-[#0B1D3A]">
                    {missions.filter((m) => m.status === 'En cours' || m.status === 'Mission ouverte').length} / {reviews.length}
                  </span>
                </div>
              </div>

              {/* Simple clean category distribution bar */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-lg font-bold text-[#0B1D3A] mb-4">
                  Répartition des demandes par catégorie
                </h2>
                <div className="space-y-3">
                  {SERVICE_CATEGORIES.map((cat) => {
                    const count = requests.filter((r) => r.categoryId === cat.id).length;
                    const pct = requests.length > 0 ? Math.round((count / requests.length) * 100) : 0;
                    return (
                      <div key={cat.id} className="text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="font-semibold text-[#0B1D3A]">{cat.nameFr}</span>
                          <span className="font-mono-tabular text-slate-500">{count} ({pct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#0B1D3A]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* B. DEMANDES */}
          {tab === 'requests' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
                  Gestion des demandes ({filteredRequests.length})
                </h1>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={reqSearch}
                    onChange={(e) => setReqSearch(e.target.value)}
                    placeholder="Rechercher dossier, client..."
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <select
                    value={reqCatFilter}
                    onChange={(e) => setReqCatFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="all">Toutes catégories</option>
                    {SERVICE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.nameFr}</option>
                    ))}
                  </select>
                  <select
                    value={reqUrgencyFilter}
                    onChange={(e) => setReqUrgencyFilter(e.target.value as 'all' | 'normal' | 'urgent_48h')}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="all">Tout délai</option>
                    <option value="urgent_48h">Urgent 48h</option>
                    <option value="normal">Normal</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {filteredRequests.map((req) => (
                  <div key={req.id} className="p-4 border border-slate-200 rounded-xl bg-[#F8F9FB] space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                      <div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular font-bold text-[#A67E2E]">{req.referenceCode}</span>
                          <span>·</span>
                          <span>{req.urgency === 'urgent_48h' ? 'URGENT 48H' : 'Normal'}</span>
                          <span>·</span>
                          <span>{req.location}</span>
                          <span>·</span>
                          <span>{req.country} ({req.timezone})</span>
                        </div>
                        <h3 className="text-sm font-bold text-[#0B1D3A] mt-1">
                          {req.serviceName} — {req.clientName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">{req.description}</p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Contact : {req.clientEmail} · WhatsApp : {req.whatsapp} · Préféré : {req.preferredContact}
                          {req.indicativeBudget ? ` · Budget indicatif : ${req.indicativeBudget}` : ''}
                          {req.attachmentNames ? ` · Pièces : ${req.attachmentNames}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          value={req.status}
                          onChange={async (e) => {
                            const nextStatus = e.target.value as RequestStatus;
                            try {
                              await updateDoc(doc(db, 'requests', req.id), {
                                status: nextStatus,
                                updatedAt: serverTimestamp(),
                              });
                              await logAudit('STATUS_REQ', 'requests', req.id, `Statut ${req.referenceCode} -> ${nextStatus}`);
                            } catch (err) {
                              logFirestoreError(err, OperationType.UPDATE, `requests/${req.id}`);
                              setErrorBanner(`Impossible de mettre à jour le statut de ${req.referenceCode}.`);
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                        >
                          {ALL_REQUEST_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setQuoteReqId(req.id);
                              setQuoteScope(req.description);
                              const gridRow = internalPricing.find((p) => p.serviceId === req.serviceId);
                              if (gridRow) {
                                setQuoteFees(gridRow.baseFeeUsd || 150);
                                setQuoteProvision(gridRow.suggestedProvisionUsd || 0);
                                setQuoteUrgencyFee(req.urgency === 'urgent_48h' ? gridRow.urgencySurchargeUsd || 50 : 0);
                                setQuoteDepositPct(gridRow.defaultDepositPercent || 50);
                              }
                              setTab('quotes');
                            }}
                            className="px-3 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
                          >
                            Créer devis
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {filteredRequests.length === 0 && (
                  <p className="text-sm text-slate-500">Aucune demande correspondante.</p>
                )}
              </div>
            </div>
          )}

          {/* C. DEVIS & GRILLE TARIFAIRE INTERNE (ADMIN ONLY) */}
          {tab === 'quotes' && isAdmin && (
            <div className="space-y-6">
              {/* Quote Builder */}
              <form onSubmit={handleSendQuote} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
                  Créer & envoyer un devis en un clic
                </h1>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Demande associée *</label>
                    <select
                      required
                      value={quoteReqId}
                      onChange={(e) => setQuoteReqId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">Sélectionner une demande...</option>
                      {requests.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.referenceCode} — {r.clientName} ({r.serviceName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Libellé options éventuelles</label>
                    <input
                      type="text"
                      value={quoteOptionsLabel}
                      onChange={(e) => setQuoteOptionsLabel(e.target.value)}
                      placeholder="Ex. Visite supplémentaire, envoi courrier..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Périmètre détaillé du devis *</label>
                  <textarea
                    rows={3}
                    required
                    value={quoteScope}
                    onChange={(e) => setQuoteScope(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Honoraires ($)</label>
                    <input type="number" min={0} value={quoteFees} onChange={(e) => setQuoteFees(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Provision ($)</label>
                    <input type="number" min={0} value={quoteProvision} onChange={(e) => setQuoteProvision(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Options ($)</label>
                    <input type="number" min={0} value={quoteOptions} onChange={(e) => setQuoteOptions(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Urgence ($)</label>
                    <input type="number" min={0} value={quoteUrgencyFee} onChange={(e) => setQuoteUrgencyFee(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Acompte (%)</label>
                    <input type="number" min={10} max={100} value={quoteDepositPct} onChange={(e) => setQuoteDepositPct(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                  </div>
                </div>

                <div className="p-3 bg-[#F8F9FB] border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs font-mono-tabular">
                  <span>Total devis : <strong>${(quoteFees + quoteProvision + quoteOptions + quoteUrgencyFee).toFixed(2)} USD</strong></span>
                  <button type="submit" className="px-5 py-2.5 bg-[#0B1D3A] text-white font-semibold rounded-lg">
                    Envoyer le devis en un clic
                  </button>
                </div>
              </form>

              {/* Sent/Accepted Quotes list */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">Devis établis ({quotes.length})</h2>
                {quotes.map((q) => (
                  <div key={q.id} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-mono-tabular font-bold text-[#A67E2E]">{q.quoteNumber}</span> · <strong>{q.clientName}</strong> · {q.serviceName}
                      <p className="text-slate-600 mt-1 font-mono-tabular">
                        Total ${q.totalUsd.toFixed(2)} (Acompte ${q.depositUsd.toFixed(2)} / Solde ${q.balanceUsd.toFixed(2)}) — Statut : <strong>{q.status}</strong>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => downloadQuotePdf(q, settings)} className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold">
                        PDF
                      </button>
                      {q.status === 'accepted' && !missions.some((m) => m.quoteId === q.id) && (
                        <button
                          type="button"
                          onClick={() => handleCreateMissionFromQuote(q)}
                          className="px-3 py-1.5 bg-[#C9A24D] text-[#0B1D3A] rounded-lg font-semibold"
                        >
                          Ouvrir la mission
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Confidential Internal Pricing Grid */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                      Grille tarifaire interne (confidentielle — jamais visible aux clients)
                    </h2>
                    <p className="text-xs text-slate-500">Sert de base de calcul lors de la création des devis.</p>
                  </div>
                  {internalPricing.length === 0 && (
                    <button
                      type="button"
                      onClick={handleInitInternalPricing}
                      className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
                    >
                      Initialiser les 33 services
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-2">Service</th>
                        <th className="py-2 pr-2">Honoraires ($)</th>
                        <th className="py-2 pr-2">Provision ($)</th>
                        <th className="py-2 pr-2">Urgence ($)</th>
                        <th className="py-2 pr-2">Acompte (%)</th>
                        <th className="py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {internalPricing.map((row) => (
                        <PricingRowEditor key={row.id} row={row} onSave={handleSavePricingRow} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* D. MISSIONS & VISITES */}
          {tab === 'missions' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">Gestion des missions</h1>
                <div className="flex flex-wrap gap-2">
                  {missions.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMissionId(m.id)}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border ${
                        activeMission?.id === m.id ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white border-slate-200'
                      }`}
                    >
                      {m.referenceCode} — {m.clientName}
                    </button>
                  ))}
                </div>

                {activeMission && (
                  <div className="pt-4 border-t border-slate-200 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-mono-tabular text-xs text-[#A67E2E] font-bold">{activeMission.referenceCode}</p>
                        <h2 className="text-lg font-bold text-[#0B1D3A]">{activeMission.serviceName} — {activeMission.clientName}</h2>
                        <p className="text-xs text-slate-600">{activeMission.location}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={activeMission.status}
                          onChange={async (e) => {
                            const st = e.target.value as MissionStatus;
                            try {
                              await updateDoc(doc(db, 'missions', activeMission.id), {
                                status: st,
                                updatedAt: serverTimestamp(),
                              });
                              await logAudit('MISSION_STATUS', 'missions', activeMission.id, `Mission ${activeMission.referenceCode} -> ${st}`);
                            } catch (err) {
                              logFirestoreError(err, OperationType.UPDATE, `missions/${activeMission.id}`);
                              setErrorBanner('Impossible de mettre à jour le statut de la mission.');
                            }
                          }}
                          className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                        >
                          {ALL_MISSION_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                        <input
                          type="date"
                          value={activeMission.nextVisitDate || ''}
                          onChange={async (e) => {
                            try {
                              await updateDoc(doc(db, 'missions', activeMission.id), {
                                nextVisitDate: e.target.value,
                                updatedAt: serverTimestamp(),
                              });
                            } catch (err) {
                              logFirestoreError(err, OperationType.UPDATE, `missions/${activeMission.id}`);
                              setErrorBanner('Impossible de mettre à jour la date de prochaine visite.');
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    {/* Schedule / Log Visit */}
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (visitTitle.trim().length < 2) {
                          setErrorBanner('Le titre de la visite doit contenir au moins 2 caractères.');
                          return;
                        }
                        try {
                          await addDoc(collection(db, 'missions', activeMission.id, 'visits'), {
                            title: visitTitle.trim(),
                            visitDate,
                            summary: visitSummary.trim() || 'Visite terrain effectuée.',
                            locationLabel: activeMission.location,
                            status: 'completed',
                            createdByUid: firebaseUser.uid,
                            createdByName: userProfile?.displayName || 'Équipe',
                            createdAt: serverTimestamp(),
                          });
                          await addDoc(collection(db, 'notifications'), {
                            audience: 'client',
                            recipientUid: activeMission.clientUid || '',
                            recipientEmail: activeMission.clientEmail.toLowerCase(),
                            type: 'visit_completed',
                            category: 'mission',
                            relatedEntityId: activeMission.id,
                            relatedTab: 'missions',
                            title: `Visite enregistrée (${activeMission.referenceCode})`.slice(0, 175),
                            body: `${visitTitle.trim()} effectuée le ${visitDate}.`.slice(0, 480),
                            read: false,
                            createdAt: serverTimestamp(),
                          }).catch(() => {});
                          setVisitTitle('');
                          setVisitSummary('');
                          notifyBanner('Visite enregistrée.');
                        } catch (err) {
                          logFirestoreError(err, OperationType.CREATE, `missions/${activeMission.id}/visits`);
                          setErrorBanner('Impossible d’enregistrer cette visite.');
                        }
                      }}
                      className="p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg space-y-3"
                    >
                      <h3 className="text-xs font-bold text-[#0B1D3A]">Ajouter une visite datée</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input type="text" required minLength={2} value={visitTitle} onChange={(e) => setVisitTitle(e.target.value)} placeholder="Titre visite (ex. Contrôle dalle R+1)" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
                        <input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
                        <input type="text" value={visitSummary} onChange={(e) => setVisitSummary(e.target.value)} placeholder="Résumé constaté" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
                      </div>
                      <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                        Enregistrer la visite
                      </button>
                    </form>

                    {/* Chronological Logged Visits */}
                    <div className="p-4 border border-slate-200 rounded-lg space-y-2.5">
                      <h3 className="text-xs font-bold text-[#0B1D3A]">Visites enregistrées ({visits.length})</h3>
                      {visits.length === 0 ? (
                        <p className="text-xs text-slate-500">Aucune visite enregistrée pour cette mission.</p>
                      ) : (
                        <div className="space-y-2">
                          {visits.map((v) => (
                            <div key={v.id} className="p-3 bg-[#F8F9FB] border border-slate-200 rounded-lg text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-[#0B1D3A]">{v.title}</span>
                                <span className="font-mono-tabular text-slate-500">{v.visitDate} · {v.status}</span>
                              </div>
                              <p className="text-slate-600 mt-1">{v.summary}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Team-Client Messages */}
                    <div className="p-4 border border-slate-200 rounded-lg space-y-3">
                      <h3 className="text-xs font-bold text-[#0B1D3A]">Messagerie client sur cette mission</h3>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {messages.map((m) => (
                          <div key={m.id} className="text-xs p-2 rounded bg-[#F8F9FB]">
                            <strong>{m.senderName}</strong> : {m.body}
                          </div>
                        ))}
                      </div>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const body = msgDraft.trim();
                          if (!body) return;
                          try {
                            await addDoc(collection(db, 'missions', activeMission.id, 'messages'), {
                              senderUid: firebaseUser.uid,
                              senderName: userProfile?.displayName || 'Équipe BEN-MAT',
                              senderRole: effectiveRole,
                              body,
                              createdAt: serverTimestamp(),
                            });
                            await addDoc(collection(db, 'notifications'), {
                              audience: 'client',
                              recipientUid: activeMission.clientUid || '',
                              recipientEmail: activeMission.clientEmail.toLowerCase(),
                              type: 'mission_message',
                              category: 'mission',
                              relatedEntityId: activeMission.id,
                              relatedTab: 'messages',
                              title: `Réponse équipe (${activeMission.referenceCode})`.slice(0, 175),
                              body: body.slice(0, 480),
                              read: false,
                              createdAt: serverTimestamp(),
                            }).catch(() => {});
                            setMsgDraft('');
                          } catch (err) {
                            logFirestoreError(err, OperationType.CREATE, `missions/${activeMission.id}/messages`);
                            setErrorBanner('Impossible d’envoyer ce message au client.');
                          }
                        }}
                        className="flex gap-2"
                      >
                        <input type="text" value={msgDraft} onChange={(e) => setMsgDraft(e.target.value)} placeholder="Répondre au client..." className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                        <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">Envoyer</button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* E. PREUVES TERRAIN (MOBILE-FIRST) & DÉPENSES */}
          {tab === 'field_proofs' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
                  Preuves terrain depuis téléphone & Dépenses
                </h1>
                {!activeMission ? (
                  <p className="text-sm text-slate-500">Aucune mission ouverte.</p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {missions.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedMissionId(m.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                            activeMission.id === m.id ? 'bg-[#0B1D3A] text-white' : 'bg-white border-slate-200'
                          }`}
                        >
                          {m.referenceCode}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleAddEvidence} className="p-5 bg-[#F8F9FB] border border-slate-200 rounded-xl space-y-4">
                      <h2 className="text-sm font-bold text-[#0B1D3A]">Ajouter une preuve sur {activeMission.referenceCode}</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select value={evType} onChange={(e) => setEvType(e.target.value as MissionEvidence['type'])} className="px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white">
                          <option value="photo">Photographie terrain</option>
                          <option value="receipt_photo">Reçu photographié</option>
                          <option value="video">Lien vidéo</option>
                          <option value="note">Note de visite</option>
                        </select>
                        <input type="text" required minLength={2} value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Titre (ex. Pose toiture)" className="px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white" />
                      </div>

                      {(evType === 'photo' || evType === 'receipt_photo') && (
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="px-4 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-2">
                            <Camera className="w-4 h-4 text-[#C9A24D]" />
                            <span>{evBusy ? 'Compression...' : 'Prendre photo / Importer'}</span>
                            <input type="file" accept="image/*" capture="environment" onChange={handleUploadProofPhoto} className="hidden" />
                          </label>
                          {evMediaUrl && <span className="text-xs text-emerald-700 font-semibold">Image prête (compressée bas débit)</span>}
                        </div>
                      )}

                      {evType === 'video' && (
                        <input type="url" value={evMediaUrl} onChange={(e) => setEvMediaUrl(e.target.value)} placeholder="URL vidéo hébergée (Drive, YouTube privé...)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                      )}

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input type="text" value={evLocation} onChange={(e) => setEvLocation(e.target.value)} placeholder="Lieu constaté (commune/quartier ou GPS autorisé)" className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                        <button type="button" onClick={handleDetectRealGps} className="px-3 py-2 border border-slate-300 bg-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 shrink-0">
                          <MapPin className="w-3.5 h-3.5 text-[#A67E2E]" />
                          <span>GPS réel (si autorisé)</span>
                        </button>
                      </div>

                      <textarea rows={2} value={evNotes} onChange={(e) => setEvNotes(e.target.value)} placeholder="Note d’observation terrain..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                      <button type="submit" className="px-5 py-2.5 bg-[#C9A24D] text-[#0B1D3A] text-xs font-bold rounded-lg">
                        Publier la preuve terrain
                      </button>
                    </form>

                    {/* Published Field Evidences */}
                    <div className="p-4 border border-slate-200 rounded-xl space-y-3">
                      <h3 className="text-xs font-bold text-[#0B1D3A]">Preuves publiées sur {activeMission.referenceCode} ({evidences.length})</h3>
                      {evidences.length === 0 ? (
                        <p className="text-xs text-slate-500">Aucune preuve publiée pour cette mission.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {evidences.map((ev) => (
                            <div key={ev.id} className="border border-slate-200 rounded-lg overflow-hidden bg-[#F8F9FB]">
                              {ev.type !== 'video' && isSafeMediaUrl(ev.mediaDataUrl) && (
                                <img
                                  src={ev.mediaDataUrl}
                                  alt={ev.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-32 object-cover"
                                />
                              )}
                              <div className="p-3 text-xs">
                                <p className="font-semibold text-[#0B1D3A]">{ev.title}</p>
                                <p className="text-[11px] text-slate-500">{ev.capturedAt}{ev.locationLabel ? ` · ${ev.locationLabel}` : ''}</p>
                                {ev.notes && <p className="text-slate-600 mt-1">{ev.notes}</p>}
                                {ev.type === 'video' && isSafeHttpUrl(ev.mediaDataUrl) && (
                                  <a href={ev.mediaDataUrl} target="_blank" rel="noopener noreferrer" className="text-[#A67E2E] font-semibold underline mt-1 inline-block">
                                    Ouvrir la vidéo
                                  </a>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Provision Expense Entry */}
                    <form onSubmit={handleAddExpense} className="p-5 bg-white border border-slate-200 rounded-xl space-y-4">
                      <h2 className="text-sm font-bold text-[#0B1D3A] flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-[#A67E2E]" />
                        <span>Saisir une dépense sur provision ({activeMission.referenceCode})</span>
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input type="text" required minLength={2} value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Libellé dépense (ex. 20 sacs ciment)" className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                        <input type="number" step="0.01" min={0.01} required value={expAmount || ''} onChange={(e) => setExpAmount(Number(e.target.value))} placeholder="Montant USD" className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                        <input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                      </div>
                      <label className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer">
                        <Camera className="w-4 h-4 text-[#A67E2E]" />
                        <span>{expReceiptUrl ? 'Reçu joint ✓' : 'Photographier / Joindre le reçu'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              setExpReceiptUrl(await compressImageFile(f, 900, 0.7));
                            } catch {
                              setErrorBanner('Impossible de lire ou compresser ce reçu.');
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      <div>
                        <button type="submit" className="px-5 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                          Enregistrer la dépense
                        </button>
                      </div>
                    </form>

                    {expenses.some((ex) => !ex.validated) && canValidateReportsAndExpenses && (
                      <div className="p-4 border border-slate-200 rounded-xl space-y-2">
                        <h3 className="text-xs font-bold text-[#0B1D3A]">Dépenses en attente de validation</h3>
                        {expenses.filter((ex) => !ex.validated).map((ex) => (
                          <div key={ex.id} className="flex flex-wrap items-center justify-between gap-2 text-xs p-2 bg-[#F8F9FB] rounded">
                            <span>{ex.title} — ${ex.amountUsd.toFixed(2)}</span>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await updateDoc(doc(db, 'missions', activeMission.id, 'expenses', ex.id), {
                                    validated: true,
                                    validatedByName: userProfile?.displayName || 'Validation',
                                  });
                                } catch (err) {
                                  logFirestoreError(err, OperationType.UPDATE, `missions/${activeMission.id}/expenses/${ex.id}`);
                                  setErrorBanner('Impossible de valider cette dépense.');
                                }
                              }}
                              className="px-3 py-1 bg-emerald-600 text-white rounded font-semibold"
                            >
                              Valider
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* F. RAPPORTS PDF */}
          {tab === 'reports' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">Gestion & Génération de Rapports PDF</h1>
              {activeMission ? (
                <>
                  <form onSubmit={handleCreateReport} className="p-5 bg-[#F8F9FB] border border-slate-200 rounded-xl space-y-4">
                    <h2 className="text-sm font-bold text-[#0B1D3A]">Nouveau rapport pour {activeMission.referenceCode}</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input type="text" required minLength={2} value={repTitle} onChange={(e) => setRepTitle(e.target.value)} placeholder="Titre du rapport" className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                      <input type="date" value={repDate} onChange={(e) => setRepDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                    </div>
                    <textarea rows={3} required minLength={5} value={repOps} onChange={(e) => setRepOps(e.target.value)} placeholder="Description détaillée des opérations..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                    <textarea rows={2} value={repObs} onChange={(e) => setRepObs(e.target.value)} placeholder="Observations terrain..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                    <textarea rows={2} value={repConc} onChange={(e) => setRepConc(e.target.value)} placeholder="Conclusion et suites..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                    <button type="submit" className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                      Enregistrer et publier le rapport
                    </button>
                  </form>

                  <div className="space-y-3">
                    {reports.map((rep) => (
                      <div key={rep.id} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#0B1D3A]">{rep.title}</p>
                          <p className="text-xs text-slate-500">
                            {rep.visitDate} · {rep.authorName} · {rep.validated ? 'Validé' : 'En attente de validation'}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {!rep.validated && canValidateReportsAndExpenses && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await updateDoc(doc(db, 'missions', activeMission.id, 'reports', rep.id), {
                                    validated: true,
                                    validatedByName: userProfile?.displayName || 'Direction',
                                  });
                                } catch (err) {
                                  logFirestoreError(err, OperationType.UPDATE, `missions/${activeMission.id}/reports/${rep.id}`);
                                  setErrorBanner('Impossible de valider ce rapport.');
                                }
                              }}
                              className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                            >
                              Valider
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadMissionReportPdf({ mission: activeMission, report: rep, expenses, settings })}
                            className="px-3 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Télécharger PDF</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500">Ouvrez une mission pour rédiger un rapport PDF.</p>
              )}
            </div>
          )}

          {/* G. PAIEMENTS & PROVISIONS (ADMIN ONLY) */}
          {tab === 'payments' && isAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">Paiements, Virements & Provisions</h1>
                  <p className="text-xs text-slate-500">Comptabilité analytique séparant honoraires BEN-MAT et provisions clients.</p>
                </div>
                <select
                  value={payMethodFilter}
                  onChange={(e) => setPayMethodFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Tous prestataires</option>
                  <option value="paypal">PayPal</option>
                  <option value="card_guest">Carte Visa / Mastercard</option>
                  <option value="mobile_money_mpesa">M-Pesa</option>
                  <option value="mobile_money_orange">Orange Money</option>
                  <option value="mobile_money_airtel">Airtel Money</option>
                  <option value="bank_transfer">Virement bancaire</option>
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-2">Reçu</th>
                      <th className="py-2 pr-2">Client</th>
                      <th className="py-2 pr-2">Moyen</th>
                      <th className="py-2 pr-2">Total USD</th>
                      <th className="py-2 pr-2">Honoraires / Prov.</th>
                      <th className="py-2 pr-2">Statut</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments
                      .filter((p) => payMethodFilter === 'all' || p.method === payMethodFilter)
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-2 font-mono-tabular font-semibold">{p.receiptNumber}</td>
                          <td className="py-3 pr-2">{p.clientName}</td>
                          <td className="py-3 pr-2">{p.method}</td>
                          <td className="py-3 pr-2 font-mono-tabular">${p.amountUsd.toFixed(2)}</td>
                          <td className="py-3 pr-2 font-mono-tabular">${p.feesPortionUsd.toFixed(0)} / ${p.provisionPortionUsd.toFixed(0)}</td>
                          <td className="py-3 pr-2">{p.status}{p.isSandboxTest ? ' (Sandbox)' : ''}</td>
                          <td className="py-3 text-right">
                            <div className="flex flex-wrap justify-end gap-2">
                              {p.status === 'awaiting_transfer_confirmation' && (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmWirePayment(p)}
                                  className="px-2.5 py-1 bg-emerald-600 text-white rounded font-semibold whitespace-nowrap"
                                >
                                  Confirmer virement
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => downloadReceiptPdf(p, settings)}
                                className="px-2.5 py-1 border border-slate-300 rounded font-semibold whitespace-nowrap"
                              >
                                PDF
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* H. CLIENTS, NOTES INTERNES, AVIS & MESSAGES CONTACT */}
          {tab === 'clients' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">Répertoire clients & Notes internes</h1>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {clients.map((c) => (
                    <div key={c.uid} className="p-4 border border-slate-200 rounded-lg text-xs flex items-center justify-between">
                      <div>
                        <p className="font-bold text-[#0B1D3A]">{c.displayName}</p>
                        <p className="text-slate-600">{c.email} · {c.country || '—'} · {c.whatsapp || '—'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedClientUid(c.uid)}
                        className="px-3 py-1.5 border border-slate-300 rounded font-semibold"
                      >
                        Note interne
                      </button>
                    </div>
                  ))}
                </div>

                {selectedClientUid && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!clientNoteText.trim()) return;
                      try {
                        await setDoc(doc(db, 'clientNotes', selectedClientUid), {
                          clientUid: selectedClientUid,
                          note: clientNoteText.trim(),
                          authorUid: firebaseUser.uid,
                          authorName: userProfile?.displayName || 'Équipe',
                          updatedAt: serverTimestamp(),
                        });
                        setClientNoteText('');
                        setSelectedClientUid('');
                        notifyBanner('Note interne enregistrée.');
                      } catch (err) {
                        logFirestoreError(err, OperationType.UPDATE, `clientNotes/${selectedClientUid}`);
                        setErrorBanner('Impossible d’enregistrer la note interne.');
                      }
                    }}
                    className="p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg space-y-2"
                  >
                    <p className="text-xs font-bold text-[#0B1D3A]">Note interne confidentielle (non visible au client)</p>
                    <textarea rows={2} required value={clientNoteText} onChange={(e) => setClientNoteText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded bg-white" />
                    <button type="submit" className="px-4 py-1.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded">Enregistrer</button>
                  </form>
                )}
              </div>

              {/* Reviews moderation */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">Modération des avis clients ({reviews.length})</h2>
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#0B1D3A]">{rev.clientName} — {rev.rating}/5 ★</p>
                      <p className="text-slate-600 mt-1">{rev.comment}</p>
                      <p className="text-slate-400 mt-1">Accord publication : {rev.consentToPublish ? 'Oui' : 'Non'} · Statut : {rev.approvedByAdmin ? 'Publié' : 'En attente'}</p>
                    </div>
                    {isAdmin && rev.consentToPublish && !rev.approvedByAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateDoc(doc(db, 'reviews', rev.id), { approvedByAdmin: true });
                            notifyBanner(`Avis de ${rev.clientName} approuvé et publié.`);
                          } catch (err) {
                            logFirestoreError(err, OperationType.UPDATE, `reviews/${rev.id}`);
                            setErrorBanner('Impossible d’approuver cet avis.');
                          }
                        }}
                        className="px-3 py-1.5 bg-emerald-600 text-white rounded font-semibold shrink-0"
                      >
                        Approuver & Publier
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Contact form messages */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">Messages page Contact ({contactMessages.length})</h2>
                {contactMessages.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun message reçu depuis le formulaire de contact.</p>
                ) : (
                  contactMessages.map((cm) => (
                    <div key={cm.id} className="p-3.5 border border-slate-200 rounded-lg text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-[#0B1D3A]">
                          {cm.subject} — {cm.name} ({cm.email})
                        </p>
                        <p className="text-slate-600 mt-1">{cm.message}</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {formatTimestamp(cm.createdAt, language)}
                          {cm.whatsapp ? ` · WhatsApp : ${cm.whatsapp}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            cm.status === 'replied' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-[#A67E2E]'
                          }`}
                        >
                          {cm.status === 'replied' ? 'Répondu' : 'Nouveau'}
                        </span>
                        {cm.status !== 'replied' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await updateDoc(doc(db, 'contactMessages', cm.id), { status: 'replied' });
                                notifyBanner(`Message de ${cm.name} marqué comme répondu.`);
                              } catch (err) {
                                logFirestoreError(err, OperationType.UPDATE, `contactMessages/${cm.id}`);
                                setErrorBanner('Impossible de mettre à jour ce message.');
                              }
                            }}
                            className="px-3 py-1 bg-[#0B1D3A] text-white rounded font-semibold"
                          >
                            Marquer répondu
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* I. CMS CONTENUS (ADMIN ONLY) */}
          {tab === 'cms' && isAdmin && (
            <div className="space-y-6">
              <form onSubmit={handleSaveCmsSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
                  CMS interne — Textes, Prix d’appel, Photos réelles & Paramètres
                </h1>
                {cmsSaved && <p className="text-xs font-semibold text-emerald-700">Paramètres publics publiés avec succès.</p>}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Prix d’appel Essentiel ($/mois)</label>
                    <input type="number" value={cmsDraft.essentielPriceUsd} onChange={(e) => setCmsDraft({ ...cmsDraft, essentielPriceUsd: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Taux du jour (1 USD = ? CDF)</label>
                    <input type="number" value={cmsDraft.usdToCdfRate} onChange={(e) => setCmsDraft({ ...cmsDraft, usdToCdfRate: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Numéro WhatsApp officiel</label>
                    <input type="text" value={cmsDraft.whatsappNumber || ''} onChange={(e) => setCmsDraft({ ...cmsDraft, whatsappNumber: e.target.value })} placeholder="+243..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail professionnel</label>
                    <input type="email" value={cmsDraft.contactEmail || ''} onChange={(e) => setCmsDraft({ ...cmsDraft, contactEmail: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone affiché</label>
                    <input type="text" value={cmsDraft.phoneDisplay || ''} onChange={(e) => setCmsDraft({ ...cmsDraft, phoneDisplay: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse bureau Kinshasa</label>
                    <input type="text" value={cmsDraft.kinshasaAddress || ''} onChange={(e) => setCmsDraft({ ...cmsDraft, kinshasaAddress: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Numéro RCCM (après validation)</label>
                    <input type="text" value={cmsDraft.rccmNumber || ''} onChange={(e) => setCmsDraft({ ...cmsDraft, rccmNumber: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">IBAN bancaire autorisé</label>
                    <input type="text" value={cmsDraft.bankIban || ''} onChange={(e) => setCmsDraft({ ...cmsDraft, bankIban: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">BIC / SWIFT</label>
                    <input type="text" value={cmsDraft.bankBic || ''} onChange={(e) => setCmsDraft({ ...cmsDraft, bankBic: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                  </div>
                </div>

                {/* Real photos & logo upload slots */}
                <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { key: 'logoDataUrl' as const, label: 'Logo officiel BEN-MAT' },
                    { key: 'teamPhotoEuropeUrl' as const, label: 'Photo réelle Équipe Europe' },
                    { key: 'teamPhotoKinshasaUrl' as const, label: 'Photo réelle Équipe Kinshasa' },
                    { key: 'officePhotoUrl' as const, label: 'Photo réelle Bureau Kinshasa' },
                  ].map((slot) => (
                    <label key={slot.key} className="p-3 border border-dashed border-slate-300 rounded-lg text-xs cursor-pointer hover:border-[#C9A24D]">
                      <span className="font-semibold text-[#0B1D3A] block">{slot.label}</span>
                      <span className="text-[11px] text-slate-500">
                        {cmsDraft[slot.key] ? 'Image chargée ✓ (remplacer)' : 'Importer photo réelle'}
                      </span>
                      <input type="file" accept="image/*" onChange={(e) => handleUploadCmsImage(slot.key, e)} className="hidden" />
                    </label>
                  ))}
                </div>

                <button type="submit" className="px-6 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                  Publier les modifications CMS
                </button>
              </form>

              {/* Add Guide Article */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newArtTitleFr.trim().length < 3 || !newArtBodyFr.trim()) {
                    setErrorBanner('Le titre (min 3 car.) et le contenu du guide sont obligatoires.');
                    return;
                  }
                  if (newArtVideo.trim() && !isSafeHttpUrl(newArtVideo)) {
                    setErrorBanner('URL vidéo invalide (http:// ou https:// requis).');
                    return;
                  }
                  const normalizedSlug = newArtTitleFr
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-+|-+$/g, '')
                    .slice(0, 60);
                  const slug = normalizedSlug.length >= 2 ? normalizedSlug : `guide-${Date.now()}`;
                  try {
                    await addDoc(collection(db, 'cmsArticles'), {
                      slug,
                      topic: newArtTopic,
                      titleFr: newArtTitleFr.trim(),
                      titleEn: newArtTitleEn.trim() || newArtTitleFr.trim(),
                      summaryFr: newArtBodyFr.slice(0, 180),
                      summaryEn: newArtBodyFr.slice(0, 180),
                      bodyFr: newArtBodyFr.trim(),
                      bodyEn: newArtBodyFr.trim(),
                      videoUrl: newArtVideo.trim(),
                      readTimeMinutes: 5,
                      published: true,
                      updatedAt: serverTimestamp(),
                    });
                    setNewArtTitleFr('');
                    setNewArtTitleEn('');
                    setNewArtBodyFr('');
                    setNewArtVideo('');
                    notifyBanner('Article publié dans Guides & conseils.');
                  } catch (err) {
                    logFirestoreError(err, OperationType.CREATE, 'cmsArticles');
                    setErrorBanner('Impossible de publier cet article.');
                  }
                }}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
              >
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">Publier un guide ou vidéo conseil ({articles.length})</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" required minLength={3} value={newArtTitleFr} onChange={(e) => setNewArtTitleFr(e.target.value)} placeholder="Titre FR" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <input type="text" value={newArtTitleEn} onChange={(e) => setNewArtTitleEn(e.target.value)} placeholder="Titre EN" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <select value={newArtTopic} onChange={(e) => setNewArtTopic(e.target.value as CmsArticle['topic'])} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                    <option value="land">Vérifier un terrain</option>
                    <option value="construction">Construire à distance</option>
                    <option value="scam_prevention">Éviter les arnaques</option>
                  </select>
                </div>
                <input type="url" value={newArtVideo} onChange={(e) => setNewArtVideo(e.target.value)} placeholder="URL vidéo (facultatif)" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <textarea rows={3} required value={newArtBodyFr} onChange={(e) => setNewArtBodyFr(e.target.value)} placeholder="Contenu du guide..." className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">Publier le guide</button>
              </form>

              {/* Add FAQ */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newFaqQFr.trim().length < 5 || newFaqAFr.trim().length < 5) {
                    setErrorBanner('La question et la réponse doivent contenir au moins 5 caractères.');
                    return;
                  }
                  try {
                    await addDoc(collection(db, 'cmsFaqs'), {
                      category: newFaqCat,
                      questionFr: newFaqQFr.trim(),
                      questionEn: newFaqQFr.trim(),
                      answerFr: newFaqAFr.trim(),
                      answerEn: newFaqAFr.trim(),
                      order: faqs.length + 1,
                      published: true,
                    });
                    setNewFaqQFr('');
                    setNewFaqAFr('');
                    notifyBanner('Question ajoutée à la FAQ.');
                  } catch (err) {
                    logFirestoreError(err, OperationType.CREATE, 'cmsFaqs');
                    setErrorBanner('Impossible d’ajouter cette question FAQ.');
                  }
                }}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
              >
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">Ajouter une FAQ ({faqs.length})</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" required minLength={5} value={newFaqQFr} onChange={(e) => setNewFaqQFr(e.target.value)} placeholder="Question" className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <select value={newFaqCat} onChange={(e) => setNewFaqCat(e.target.value as CmsFaq['category'])} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                    <option value="payments">Paiements</option>
                    <option value="delays">Délais</option>
                    <option value="confidentiality">Confidentialité</option>
                    <option value="missions">Missions</option>
                    <option value="quotes">Devis</option>
                    <option value="provisions">Provisions</option>
                    <option value="refunds">Remboursements</option>
                  </select>
                </div>
                <textarea rows={2} required minLength={5} value={newFaqAFr} onChange={(e) => setNewFaqAFr(e.target.value)} placeholder="Réponse..." className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">Ajouter à la FAQ</button>
              </form>
            </div>
          )}

          {/* J. RÔLES ÉQUIPE & JOURNAL D'AUDIT (ADMIN ONLY) */}
          {tab === 'audit_roles' && isAdmin && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!roleUid.trim() || !isValidEmail(roleEmail)) {
                    setErrorBanner('UID Firebase et e-mail valide requis.');
                    return;
                  }
                  try {
                    await setDoc(doc(db, 'staffRoles', roleUid.trim()), {
                      uid: roleUid.trim(),
                      email: roleEmail.trim().toLowerCase(),
                      displayName: roleName.trim(),
                      role: roleType,
                      active: true,
                      assignedBy: firebaseUser.uid,
                      updatedAt: serverTimestamp(),
                    });
                    await logAudit('ASSIGN_ROLE', 'staffRoles', roleUid.trim(), `Rôle ${roleType} attribué à ${roleEmail}`);
                    setRoleUid('');
                    setRoleEmail('');
                    setRoleName('');
                    notifyBanner('Rôle équipe enregistré.');
                  } catch (err) {
                    logFirestoreError(err, OperationType.CREATE, `staffRoles/${roleUid.trim()}`);
                    setErrorBanner('Impossible d’enregistrer ce rôle équipe.');
                  }
                }}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
                  Gestion des rôles équipe (Associés, Coordonnatrice, Resp. Opérations)
                </h1>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input type="text" required value={roleUid} onChange={(e) => setRoleUid(e.target.value)} placeholder="UID Firebase utilisateur" className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular" />
                  <input type="email" required value={roleEmail} onChange={(e) => setRoleEmail(e.target.value)} placeholder="E-mail" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <input type="text" value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="Nom" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  <select value={roleType} onChange={(e) => setRoleType(e.target.value as 'coordinator' | 'operations_manager' | 'admin')} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                    <option value="coordinator">Coordonnatrice (sans paiements)</option>
                    <option value="operations_manager">Responsable opérations (évolutif)</option>
                    <option value="admin">Administrateur (Associé)</option>
                  </select>
                </div>
                <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg">
                  Attribuer le rôle
                </button>

                {staffRoles.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
                    {staffRoles.map((sr) => (
                      <div key={sr.id} className="p-2.5 bg-[#F8F9FB] rounded flex flex-wrap justify-between gap-2">
                        <span className="break-all"><strong>{sr.displayName || sr.email}</strong> ({sr.role}) · UID: {sr.uid}</span>
                        <span>{sr.active ? 'Actif' : 'Inactif'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </form>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#0B1D3A]">Journal d’audit immuable ({auditLogs.length})</h2>
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-2">Date</th>
                        <th className="py-2 pr-2">Auteur</th>
                        <th className="py-2 pr-2">Rôle</th>
                        <th className="py-2 pr-2">Opération</th>
                        <th className="py-2">Détail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 pr-2 font-mono-tabular">{formatTimestamp(log.createdAt, language)}</td>
                          <td className="py-2 pr-2">{log.actorEmail}</td>
                          <td className="py-2 pr-2">{log.actorRole}</td>
                          <td className="py-2 pr-2 font-mono-tabular font-semibold">{log.action}</td>
                          <td className="py-2">{log.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function PricingRowEditor({
  row,
  onSave,
}: {
  row: InternalPricingItem;
  onSave: (updated: InternalPricingItem) => Promise<void>;
}) {
  const [fee, setFee] = useState(row.baseFeeUsd);
  const [prov, setProv] = useState(row.suggestedProvisionUsd);
  const [urg, setUrg] = useState(row.urgencySurchargeUsd);
  const [dep, setDep] = useState(row.defaultDepositPercent);

  useEffect(() => {
    setFee(row.baseFeeUsd);
    setProv(row.suggestedProvisionUsd);
    setUrg(row.urgencySurchargeUsd);
    setDep(row.defaultDepositPercent);
  }, [row.baseFeeUsd, row.suggestedProvisionUsd, row.urgencySurchargeUsd, row.defaultDepositPercent]);

  return (
    <tr>
      <td className="py-2 pr-2 font-medium text-[#0B1D3A]">{row.serviceName}</td>
      <td className="py-2 pr-2">
        <input type="number" min={0} value={fee} onChange={(e) => setFee(Number(e.target.value))} className="w-20 px-2 py-1 border border-slate-300 rounded font-mono-tabular" />
      </td>
      <td className="py-2 pr-2">
        <input type="number" min={0} value={prov} onChange={(e) => setProv(Number(e.target.value))} className="w-20 px-2 py-1 border border-slate-300 rounded font-mono-tabular" />
      </td>
      <td className="py-2 pr-2">
        <input type="number" min={0} value={urg} onChange={(e) => setUrg(Number(e.target.value))} className="w-20 px-2 py-1 border border-slate-300 rounded font-mono-tabular" />
      </td>
      <td className="py-2 pr-2">
        <input type="number" min={10} max={100} value={dep} onChange={(e) => setDep(Number(e.target.value))} className="w-16 px-2 py-1 border border-slate-300 rounded font-mono-tabular" />
      </td>
      <td className="py-2">
        <button
          type="button"
          onClick={() =>
            onSave({
              ...row,
              baseFeeUsd: Number.isFinite(fee) && fee >= 0 ? fee : 0,
              suggestedProvisionUsd: Number.isFinite(prov) && prov >= 0 ? prov : 0,
              urgencySurchargeUsd: Number.isFinite(urg) && urg >= 0 ? urg : 0,
              defaultDepositPercent: Math.min(100, Math.max(10, Number.isFinite(dep) ? dep : 50)),
            })
          }
          className="px-2.5 py-1 bg-[#0B1D3A] text-white rounded font-semibold"
        >
          Enregistrer
        </button>
      </td>
    </tr>
  );
}

export type Language = 'fr' | 'en';

export type UserRole = 'client' | 'coordinator' | 'operations_manager' | 'admin';

export type RequestStatus =
  | 'Nouvelle demande'
  | 'En analyse'
  | 'Devis en préparation'
  | 'Devis envoyé'
  | 'Devis accepté'
  | 'Devis refusé'
  | "En attente d'acompte"
  | 'Mission ouverte'
  | 'En cours'
  | 'En attente de solde'
  | 'Terminée'
  | 'Annulée';

export type MissionStatus =
  | 'Mission ouverte'
  | 'En cours'
  | 'En attente de solde'
  | 'Terminée'
  | 'Annulée';

export type PaymentMethod =
  | 'paypal'
  | 'card_guest'
  | 'mobile_money_mpesa'
  | 'mobile_money_orange'
  | 'mobile_money_airtel'
  | 'bank_transfer';

export interface ServiceCategory {
  id: string;
  number: string;
  nameFr: string;
  nameEn: string;
  summaryFr: string;
  summaryEn: string;
  iconName: 'Building2' | 'Users' | 'Scale' | 'Briefcase' | 'ShieldCheck' | 'Plane';
  bgImage: string;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  code: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  objectiveFr: string;
  objectiveEn: string;
  includedFr: string[];
  includedEn: string[];
  processFr: string[];
  processEn: string[];
  requiredDocsFr: string[];
  requiredDocsEn: string[];
  deliverablesFr: string[];
  deliverablesEn: string[];
  faqs: Array<{
    qFr: string;
    aFr: string;
    qEn: string;
    aEn: string;
  }>;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  country?: string;
  timezone?: string;
  whatsapp?: string;
  language: Language;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KinshasaContact {
  id: string;
  clientUid: string;
  name: string;
  relationship: string;
  phone: string;
  commune?: string;
  notes?: string;
  canViewPayments: false;
  createdAt?: unknown;
}

export interface StaffRoleRecord {
  id: string;
  uid: string;
  email: string;
  displayName?: string;
  role: 'admin' | 'coordinator' | 'operations_manager';
  active: boolean;
  assignedBy: string;
  updatedAt?: unknown;
}

export interface PublicSettings {
  essentielPriceUsd: number;
  usdToCdfRate: number;
  whatsappNumber?: string;
  contactEmail?: string;
  phoneDisplay?: string;
  kinshasaAddress?: string;
  europeOfficeLabel?: string;
  rccmNumber?: string;
  bankBeneficiary?: string;
  bankIban?: string;
  bankBic?: string;
  heroTitleFr?: string;
  heroTitleEn?: string;
  heroSubtitleFr?: string;
  heroSubtitleEn?: string;
  logoDataUrl?: string;
  teamPhotoEuropeUrl?: string;
  teamPhotoKinshasaUrl?: string;
  officePhotoUrl?: string;
  sereniteSummaryFr?: string;
  sereniteSummaryEn?: string;
  premiumSummaryFr?: string;
  premiumSummaryEn?: string;
  updatedAt?: unknown;
}

export interface CmsArticle {
  id: string;
  slug: string;
  topic: 'land' | 'construction' | 'scam_prevention';
  titleFr: string;
  titleEn: string;
  summaryFr?: string;
  summaryEn?: string;
  bodyFr?: string;
  bodyEn?: string;
  videoUrl?: string;
  readTimeMinutes?: number;
  published: boolean;
  updatedAt?: unknown;
}

export interface CmsFaq {
  id: string;
  category: 'payments' | 'delays' | 'confidentiality' | 'missions' | 'quotes' | 'provisions' | 'refunds';
  questionFr: string;
  questionEn: string;
  answerFr: string;
  answerEn: string;
  order?: number;
  published: boolean;
}

export interface InternalPricingItem {
  id: string;
  serviceId: string;
  serviceName: string;
  category?: string;
  baseFeeUsd: number;
  suggestedProvisionUsd: number;
  urgencySurchargeUsd: number;
  defaultDepositPercent: number;
  notes?: string;
  updatedAt?: unknown;
}

export interface ServiceRequestRecord {
  id: string;
  referenceCode: string;
  clientUid: string;
  categoryId: string;
  serviceId: string;
  serviceName: string;
  description: string;
  location: string;
  urgency: 'normal' | 'urgent_48h';
  clientName: string;
  country: string;
  timezone: string;
  clientEmail: string;
  whatsapp: string;
  preferredContact: 'whatsapp' | 'email' | 'phone';
  privacyAccepted: boolean;
  indicativeBudget?: string;
  attachmentNames?: string;
  language: Language;
  status: RequestStatus;
  assignedToUid?: string;
  assignedToName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuoteRecord {
  id: string;
  quoteNumber: string;
  requestId: string;
  requestReference?: string;
  clientUid?: string;
  clientEmail: string;
  clientName: string;
  serviceName: string;
  scopeSummary: string;
  feesUsd: number;
  provisionUsd: number;
  optionsUsd: number;
  optionsLabel?: string;
  urgencyFeeUsd: number;
  totalUsd: number;
  depositUsd: number;
  balanceUsd: number;
  status: 'draft' | 'sent' | 'accepted' | 'refused';
  termsAccepted: boolean;
  signatureName?: string;
  acceptedAt?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MissionRecord {
  id: string;
  referenceCode: string;
  requestId?: string;
  quoteId?: string;
  clientUid?: string;
  clientEmail: string;
  clientName: string;
  serviceName: string;
  category?: string;
  location: string;
  description: string;
  assignedToUid?: string;
  assignedToName?: string;
  status: MissionStatus;
  nextVisitDate?: string;
  provisionTotalUsd: number;
  provisionSpentUsd: number;
  feesUsd: number;
  balanceUsd: number;
  depositPaid: boolean;
  balancePaid: boolean;
  balancePaymentId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MissionVisit {
  id: string;
  title: string;
  visitDate: string;
  summary: string;
  locationLabel?: string;
  status: 'planned' | 'completed';
  createdByUid: string;
  createdByName?: string;
  createdAt?: unknown;
}

export interface MissionEvidence {
  id: string;
  type: 'photo' | 'video' | 'receipt_photo' | 'note';
  title: string;
  notes?: string;
  mediaDataUrl?: string;
  capturedAt: string;
  locationLabel?: string;
  createdByUid: string;
  createdByName?: string;
  createdAt?: unknown;
}

export interface MissionExpense {
  id: string;
  title: string;
  category?: string;
  amountUsd: number;
  receiptDataUrl?: string;
  expenseDate: string;
  validated: boolean;
  validatedByName?: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface MissionReport {
  id: string;
  title: string;
  visitDate: string;
  operationsSummary: string;
  observations?: string;
  conclusion?: string;
  authorName: string;
  validated: boolean;
  validatedByName?: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface MissionMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  invoiceNumber: string;
  clientUid: string;
  clientEmail: string;
  clientName: string;
  quoteId?: string;
  missionId?: string;
  subscriptionId?: string;
  type: 'deposit' | 'balance' | 'subscription';
  method: PaymentMethod;
  amountUsd: number;
  currencyPaid: 'USD' | 'CDF';
  amountPaidOriginal: number;
  exchangeRateUsed: number;
  feesPortionUsd: number;
  provisionPortionUsd: number;
  providerReference?: string;
  transferProofNote?: string;
  status: 'pending_verification' | 'awaiting_transfer_confirmation' | 'confirmed' | 'failed';
  isSandboxTest?: boolean;
  confirmedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionRecord {
  id: string;
  clientUid: string;
  clientEmail: string;
  clientName: string;
  planId: 'essentiel' | 'serenite' | 'premium' | 'suivi_chantier';
  planName: string;
  monthlyUsd: number;
  status: 'active' | 'pending_payment' | 'cancellation_requested' | 'cancelled';
  nextBillingDate?: string;
  cancellationReason?: string;
  lastPaymentId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReviewRecord {
  id: string;
  missionId: string;
  clientUid: string;
  clientName: string;
  country?: string;
  serviceName?: string;
  rating: number;
  comment: string;
  consentToPublish: boolean;
  approvedByAdmin: boolean;
  createdAt?: unknown;
}

export type NotificationType =
  | 'new_request'
  | 'contact_question'
  | 'mission_message'
  | 'quote_sent'
  | 'quote_accepted'
  | 'quote_refused'
  | 'payment_received'
  | 'wire_pending'
  | 'subscription_created'
  | 'subscription_cancel'
  | 'visit_completed'
  | 'report_available'
  | 'expense_added'
  | 'invoice_due'
  | 'review_submitted';

export interface NotificationRecord {
  id: string;
  audience?: 'client' | 'team' | 'admin';
  recipientUid?: string;
  recipientEmail: string;
  type: NotificationType;
  category?: 'request' | 'question' | 'transaction' | 'mission';
  relatedEntityId?: string;
  relatedTab?: string;
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  createdAt?: unknown;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  whatsapp?: string;
  subject: string;
  message: string;
  language: Language;
  status: 'new' | 'replied';
  createdAt?: unknown;
}

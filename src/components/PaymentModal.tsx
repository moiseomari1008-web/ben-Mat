import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Building, CheckCircle2, CreditCard, ExternalLink, ShieldCheck, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { db, logFirestoreError, OperationType } from '../lib/firebase';
import type { PaymentMethod, PaymentRecord } from '../types';
import { downloadReceiptPdf } from '../utils/pdfGenerator';
import { isSafeHttpUrl } from '../utils/urlSafety';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  amountUsd: number;
  feesPortionUsd: number;
  provisionPortionUsd: number;
  paymentType: 'deposit' | 'balance' | 'subscription';
  description: string;
  quoteId?: string;
  missionId?: string;
  subscriptionId?: string;
  onSuccess: (payment: PaymentRecord) => void;
}

export function PaymentModal({
  open,
  onClose,
  amountUsd,
  feesPortionUsd,
  provisionPortionUsd,
  paymentType,
  description,
  quoteId,
  missionId,
  subscriptionId,
  onSuccess,
}: PaymentModalProps) {
  const { language, firebaseUser, userProfile, settings } = useApp();
  const isFr = language === 'fr';

  const [method, setMethod] = useState<PaymentMethod>('paypal');
  const [currencyPaid, setCurrencyPaid] = useState<'USD' | 'CDF'>('USD');
  const [mobilePhone, setMobilePhone] = useState('');
  const [transferProofNote, setTransferProofNote] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [completedPayment, setCompletedPayment] = useState<PaymentRecord | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [pendingApproveUrl, setPendingApproveUrl] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError('');
      setCompletedPayment(null);
      setPendingOrderId(null);
      setPendingApproveUrl(null);
      setProcessing(false);
    }
  }, [open, quoteId, missionId, subscriptionId, amountUsd]);

  if (!open) return null;

  const exchangeRate = settings.usdToCdfRate || 2850;
  const isMobileMoney = method.startsWith('mobile_money_');
  const effectiveCurrency: 'USD' | 'CDF' = isMobileMoney ? currencyPaid : 'USD';
  const safeAmountUsd = Number.isFinite(amountUsd) && amountUsd > 0 ? amountUsd : 0;
  const amountOriginal =
    effectiveCurrency === 'CDF'
      ? Math.round(safeAmountUsd * exchangeRate)
      : Number(safeAmountUsd.toFixed(2));

  const completeVerificationAndRecord = async (orderId: string, idToken: string) => {
    if (!firebaseUser || !firebaseUser.email) return;
    const nowSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const paymentId = `pay_${Date.now()}_${nowSuffix.toLowerCase()}`;
    const receiptNumber = `REC-${new Date().getFullYear()}-${nowSuffix}`;
    const invoiceNumber = `FAC-${new Date().getFullYear()}-${nowSuffix}`;

    const verifyResp = await fetch('/api/payments/capture-verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        orderId,
        method,
        amountUsd: safeAmountUsd,
        mobilePhone: isMobileMoney ? mobilePhone.trim() : undefined,
      }),
    });
    const verifyData = (await verifyResp.json()) as {
      verified?: boolean;
      isSandboxTest?: boolean;
      providerReference?: string;
      error?: string;
    };
    if (!verifyResp.ok || !verifyData.verified) {
      throw new Error(verifyData.error || 'Paiement non vérifié par le serveur.');
    }

    const record: Omit<PaymentRecord, 'id'> = {
      receiptNumber,
      invoiceNumber,
      clientUid: firebaseUser.uid,
      clientEmail: firebaseUser.email,
      clientName: userProfile?.displayName || firebaseUser.displayName || firebaseUser.email,
      quoteId: quoteId || '',
      missionId: missionId || '',
      subscriptionId: subscriptionId || '',
      type: paymentType,
      method,
      amountUsd: safeAmountUsd,
      currencyPaid: effectiveCurrency,
      amountPaidOriginal: amountOriginal,
      exchangeRateUsed: exchangeRate,
      feesPortionUsd,
      provisionPortionUsd,
      providerReference: verifyData.providerReference || orderId,
      transferProofNote: '',
      status: 'confirmed',
      isSandboxTest: Boolean(verifyData.isSandboxTest),
      confirmedByUid: 'server_verified',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'payments', paymentId), record);

    // In-app notifications for Client & Admin on verified transaction
    await Promise.all([
      addDoc(collection(db, 'notifications'), {
        audience: 'client',
        recipientUid: firebaseUser.uid,
        recipientEmail: firebaseUser.email.toLowerCase(),
        type: 'payment_received',
        category: 'transaction',
        relatedEntityId: paymentId,
        relatedTab: 'payments',
        title: `Paiement confirmé (${receiptNumber})`.slice(0, 175),
        body: `Montant réglé : $${safeAmountUsd.toFixed(2)} USD (${amountOriginal} ${effectiveCurrency}) via ${method}.`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }),
      addDoc(collection(db, 'notifications'), {
        audience: 'admin',
        recipientUid: '',
        recipientEmail: 'moiseomari1008@gmail.com',
        type: 'payment_received',
        category: 'transaction',
        relatedEntityId: paymentId,
        relatedTab: 'payments',
        title: `Transaction reçue : ${receiptNumber} ($${safeAmountUsd.toFixed(2)})`.slice(0, 175),
        body: `${record.clientName} (${firebaseUser.email}) · ${method} · ${description}${verifyData.isSandboxTest ? ' [Test Sandbox]' : ''}`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }),
    ]).catch(() => {});

    // Automatic email receipt notification
    await fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        eventType: 'payment_receipt',
        recipientEmail: firebaseUser.email,
        subject: `BEN-MAT SERVICES — Reçu de paiement ${receiptNumber}`,
        body: `Bonjour,\n\nVotre paiement de $${safeAmountUsd.toFixed(2)} USD (${amountOriginal} ${effectiveCurrency}) via ${method} a été enregistré (${verifyData.isSandboxTest ? 'Test Sandbox' : 'Confirmé'}).\nRéférence : ${record.providerReference}\nVentilation : Honoraires $${feesPortionUsd.toFixed(2)} | Provision séparée $${provisionPortionUsd.toFixed(2)}.`,
        notifyTeam: true,
        teamSubject: `[Paiement ${receiptNumber}] $${safeAmountUsd.toFixed(2)} USD via ${method}`,
        teamBody: `Client : ${firebaseUser.email}\nRéf : ${record.providerReference}`,
      }),
    }).catch(() => {});

    setPendingOrderId(null);
    setPendingApproveUrl(null);
    const saved: PaymentRecord = { id: paymentId, ...record };
    setCompletedPayment(saved);
    onSuccess(saved);
  };

  const handlePay = async () => {
    if (!firebaseUser || !firebaseUser.email) {
      setError(isFr ? 'Veuillez vous connecter pour effectuer un paiement.' : 'Please sign in to pay.');
      return;
    }
    if (!firebaseUser.emailVerified) {
      setError(isFr ? 'Veuillez confirmer votre adresse e-mail avant de payer.' : 'Please verify your email address before paying.');
      return;
    }
    if (safeAmountUsd <= 0) {
      setError(isFr ? 'Montant à régler invalide.' : 'Invalid payment amount.');
      return;
    }

    setError('');
    setProcessing(true);

    try {
      const nowSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
      const paymentId = `pay_${Date.now()}_${nowSuffix.toLowerCase()}`;
      const receiptNumber = `REC-${new Date().getFullYear()}-${nowSuffix}`;
      const invoiceNumber = `FAC-${new Date().getFullYear()}-${nowSuffix}`;

      if (method === 'bank_transfer') {
        if (transferProofNote.trim().length < 5) {
          setError(
            isFr
              ? 'Indiquez la référence du virement ou un justificatif (minimum 5 caractères).'
              : 'Enter the wire reference or proof note (min 5 characters).'
          );
          setProcessing(false);
          return;
        }

        const record: Omit<PaymentRecord, 'id'> = {
          receiptNumber,
          invoiceNumber,
          clientUid: firebaseUser.uid,
          clientEmail: firebaseUser.email,
          clientName: userProfile?.displayName || firebaseUser.displayName || firebaseUser.email,
          quoteId: quoteId || '',
          missionId: missionId || '',
          subscriptionId: subscriptionId || '',
          type: paymentType,
          method,
          amountUsd: safeAmountUsd,
          currencyPaid: 'USD',
          amountPaidOriginal: safeAmountUsd,
          exchangeRateUsed: exchangeRate,
          feesPortionUsd,
          provisionPortionUsd,
          providerReference: transferProofNote.trim().slice(0, 100),
          transferProofNote: transferProofNote.trim(),
          status: 'awaiting_transfer_confirmation',
          isSandboxTest: false,
          confirmedByUid: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(doc(db, 'payments', paymentId), record);

        await Promise.all([
          addDoc(collection(db, 'notifications'), {
            audience: 'client',
            recipientUid: firebaseUser.uid,
            recipientEmail: firebaseUser.email.toLowerCase(),
            type: 'wire_pending',
            category: 'transaction',
            relatedEntityId: paymentId,
            relatedTab: 'payments',
            title: `Virement déclaré (${receiptNumber})`.slice(0, 175),
            body: `Votre déclaration de virement de $${safeAmountUsd.toFixed(2)} USD (${description}) est en attente de validation bancaire.`.slice(0, 480),
            read: false,
            createdAt: serverTimestamp(),
          }),
          addDoc(collection(db, 'notifications'), {
            audience: 'admin',
            recipientUid: '',
            recipientEmail: 'moiseomari1008@gmail.com',
            type: 'wire_pending',
            category: 'transaction',
            relatedEntityId: paymentId,
            relatedTab: 'payments',
            title: `Virement à confirmer : ${receiptNumber} ($${safeAmountUsd.toFixed(2)})`.slice(0, 175),
            body: `${record.clientName} (${firebaseUser.email}) — ${description} · Réf : ${transferProofNote.trim()}`.slice(0, 480),
            read: false,
            createdAt: serverTimestamp(),
          }),
        ]).catch(() => {});

        const saved: PaymentRecord = { id: paymentId, ...record };
        setCompletedPayment(saved);
        onSuccess(saved);
        setProcessing(false);
        return;
      }

      const idToken = await firebaseUser.getIdToken();

      if (pendingOrderId && pendingApproveUrl) {
        await completeVerificationAndRecord(pendingOrderId, idToken);
        return;
      }

      // Server-side checkout creation
      const checkoutResp = await fetch('/api/payments/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          amountUsd: safeAmountUsd,
          method,
          currencyPaid: effectiveCurrency,
          exchangeRate,
          description,
        }),
      });
      const checkoutData = (await checkoutResp.json()) as {
        orderId?: string;
        approveUrl?: string | null;
        mode?: string;
        error?: string;
      };
      if (!checkoutResp.ok || !checkoutData.orderId) {
        throw new Error(checkoutData.error || 'Échec initialisation paiement.');
      }

      if (checkoutData.approveUrl && isSafeHttpUrl(checkoutData.approveUrl)) {
        setPendingOrderId(checkoutData.orderId);
        setPendingApproveUrl(checkoutData.approveUrl);
        setProcessing(false);
        return;
      }

      await completeVerificationAndRecord(checkoutData.orderId, idToken);
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, 'payments');
      setError(
        err instanceof Error && err.message.includes('permission')
          ? isFr
            ? 'Permissions insuffisantes ou e-mail non vérifié pour enregistrer le paiement.'
            : 'Insufficient permissions or unverified email to record payment.'
          : err instanceof Error
          ? err.message
          : 'Erreur lors du paiement.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 sm:p-8 relative my-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute right-4 top-4 p-1.5 text-slate-400 hover:text-[#0B1D3A]"
        >
          <X className="w-5 h-5" />
        </button>

        {completedPayment ? (
          <div className="text-center py-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-[#0B1D3A] mt-3">
              {completedPayment.method === 'bank_transfer'
                ? isFr
                  ? 'Déclaration de virement enregistrée'
                  : 'Wire Transfer Declared'
                : isFr
                ? 'Paiement vérifié et enregistré'
                : 'Payment Verified & Recorded'}
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              {completedPayment.method === 'bank_transfer'
                ? isFr
                  ? 'Un administrateur BEN-MAT confirmera la réception effective sur le compte bancaire.'
                  : 'A BEN-MAT administrator will confirm receipt on the bank account.'
                : completedPayment.isSandboxTest
                ? isFr
                  ? 'Transaction vérifiée en mode test Sandbox (aucun débit réel tant que les clés marchandes live ne sont pas branchées).'
                  : 'Verified in Sandbox Test mode (no live charge until merchant production keys are configured).'
                : isFr
                ? 'Votre reçu automatique vient d’être généré et envoyé par e-mail.'
                : 'Your automatic receipt has been generated and emailed.'}
            </p>
            <div className="mt-5 p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg text-xs text-left space-y-1 font-mono-tabular">
              <div>Reçu : {completedPayment.receiptNumber}</div>
              <div>Facture : {completedPayment.invoiceNumber}</div>
              <div>Montant : ${completedPayment.amountUsd.toFixed(2)} USD ({completedPayment.amountPaidOriginal} {completedPayment.currencyPaid})</div>
              <div>Réf. : {completedPayment.providerReference}</div>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => downloadReceiptPdf(completedPayment, settings)}
                className="px-5 py-2.5 bg-[#0B1D3A] text-white text-xs font-semibold rounded-lg"
              >
                {isFr ? 'Télécharger le reçu PDF' : 'Download Receipt PDF'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 border border-slate-200 text-xs font-semibold rounded-lg text-[#0B1D3A]"
              >
                {isFr ? 'Fermer' : 'Close'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-xs font-semibold text-[#A67E2E]">BEN-MAT SERVICES · PAIEMENT SÉCURISÉ</p>
            <h2 className="font-display text-2xl font-bold text-[#0B1D3A] mt-1">{description}</h2>

            <div className="mt-4 p-4 bg-[#F8F9FB] border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600 space-y-0.5">
                <div>{isFr ? 'Honoraires' : 'Fees'} : <span className="font-mono-tabular font-semibold text-[#0B1D3A]">${feesPortionUsd.toFixed(2)}</span></div>
                <div>{isFr ? 'Provision séparée' : 'Separate Provision'} : <span className="font-mono-tabular font-semibold text-[#0B1D3A]">${provisionPortionUsd.toFixed(2)}</span></div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 block">{isFr ? 'Montant à régler' : 'Amount due'}</span>
                <span className="font-mono-tabular text-2xl font-bold text-[#0B1D3A]">${safeAmountUsd.toFixed(2)} USD</span>
              </div>
            </div>

            {error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>
            )}

            {pendingApproveUrl ? (
              <div className="mt-5 p-5 border border-[#C9A24D] bg-[#F8F9FB] rounded-xl space-y-4 text-xs">
                <p className="font-semibold text-[#0B1D3A]">
                  {isFr
                    ? 'Étape 1 : Autorisez le paiement dans votre fenêtre PayPal sécurisée'
                    : 'Step 1: Authorize payment in your secure PayPal window'}
                </p>
                <a
                  href={pendingApproveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C9A24D] text-[#0B1D3A] font-semibold rounded-lg hover:bg-[#d8b463]"
                >
                  <span>{isFr ? 'Ouvrir PayPal pour autoriser' : 'Open PayPal Checkout'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <p className="text-slate-600">
                  {isFr
                    ? 'Étape 2 : Une fois l’autorisation effectuée sur PayPal, cliquez ci-dessous pour vérifier et enregistrer le reçu :'
                    : 'Step 2: After approving on PayPal, click below to verify and record your receipt:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handlePay}
                    disabled={processing}
                    className="px-4 py-2.5 bg-[#0B1D3A] text-white font-semibold rounded-lg disabled:opacity-50"
                  >
                    {processing
                      ? isFr
                        ? 'Vérification en cours...'
                        : 'Verifying...'
                      : isFr
                      ? 'J’ai validé sur PayPal — Vérifier'
                      : 'I Approved on PayPal — Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingOrderId(null);
                      setPendingApproveUrl(null);
                    }}
                    className="px-3 py-2.5 border border-slate-300 text-slate-700 font-semibold rounded-lg"
                  >
                    {isFr ? 'Changer de moyen' : 'Change method'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    {isFr ? 'Choisissez votre moyen de paiement' : 'Choose your payment method'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { id: 'paypal', label: 'PayPal Checkout (Diaspora)', icon: ShieldCheck },
                      { id: 'card_guest', label: 'Visa / Mastercard (invité PayPal)', icon: CreditCard },
                      { id: 'mobile_money_mpesa', label: 'M-Pesa (RDC)', icon: Smartphone },
                      { id: 'mobile_money_orange', label: 'Orange Money (RDC)', icon: Smartphone },
                      { id: 'mobile_money_airtel', label: 'Airtel Money (RDC)', icon: Smartphone },
                      { id: 'bank_transfer', label: 'Virement bancaire international', icon: Building },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMethod(opt.id as PaymentMethod)}
                          className={`p-3 rounded-lg border text-left text-xs font-semibold flex items-center gap-2 transition-colors ${
                            method === opt.id
                              ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#C9A24D]'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${method === opt.id ? 'text-[#C9A24D]' : 'text-[#A67E2E]'}`} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isMobileMoney && (
                  <div className="mt-4 p-4 border border-slate-200 rounded-lg space-y-3 bg-[#F8F9FB]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0B1D3A]">
                        {isFr ? 'Devise Mobile Money' : 'Mobile Money Currency'}
                      </span>
                      <div className="inline-flex border border-slate-300 rounded-md overflow-hidden text-xs">
                        <button
                          type="button"
                          onClick={() => setCurrencyPaid('USD')}
                          className={`px-3 py-1 font-semibold ${currencyPaid === 'USD' ? 'bg-[#0B1D3A] text-white' : 'bg-white text-slate-700'}`}
                        >
                          USD ($)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrencyPaid('CDF')}
                          className={`px-3 py-1 font-semibold ${currencyPaid === 'CDF' ? 'bg-[#0B1D3A] text-white' : 'bg-white text-slate-700'}`}
                        >
                          CDF (FC)
                        </button>
                      </div>
                    </div>
                    {currencyPaid === 'CDF' && (
                      <p className="text-xs text-slate-600 font-mono-tabular">
                        Taux du jour appliqué : 1 USD = {exchangeRate} CDF → Total : {amountOriginal.toLocaleString('fr-FR')} CDF
                      </p>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isFr ? 'Numéro Mobile Money RDC *' : 'DRC Mobile Money Number *'}
                      </label>
                      <input
                        type="text"
                        value={mobilePhone}
                        onChange={(e) => setMobilePhone(e.target.value)}
                        placeholder="+243 81 / 82 / 84 / 89 / 99..."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {method === 'bank_transfer' && (
                  <div className="mt-4 p-4 border border-slate-200 rounded-lg space-y-3 bg-[#F8F9FB] text-xs">
                    <p className="font-semibold text-[#0B1D3A]">
                      {isFr ? 'Coordonnées bancaires autorisées :' : 'Authorized Bank Details:'}
                    </p>
                    <div className="font-mono-tabular text-slate-700 space-y-0.5">
                      <div>Bénéficiaire : {settings.bankBeneficiary || 'À confirmer par BEN-MAT'}</div>
                      <div>IBAN : {settings.bankIban || 'À configurer'}</div>
                      <div>BIC/SWIFT : {settings.bankBic || 'À configurer'}</div>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        {isFr ? 'Référence de votre virement / preuve *' : 'Wire reference / proof note *'}
                      </label>
                      <input
                        type="text"
                        value={transferProofNote}
                        onChange={(e) => setTransferProofNote(e.target.value)}
                        placeholder={isFr ? 'Ex. Virement SEPA réf. 2026-...' : 'e.g. Wire ref. 2026-...'}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                <p className="mt-4 text-[11px] text-slate-500">
                  {isFr
                    ? 'Aucune donnée de carte bancaire n’est stockée sur BEN-MAT SERVICES. Toute transaction est vérifiée côté serveur.'
                    : 'No bank card data is stored on BEN-MAT SERVICES. Every transaction is server-verified.'}
                </p>

                <button
                  type="button"
                  onClick={handlePay}
                  disabled={processing}
                  className="mt-5 w-full py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52] disabled:opacity-50"
                >
                  {processing
                    ? isFr
                      ? 'Vérification serveur en cours...'
                      : 'Server verification in progress...'
                    : method === 'bank_transfer'
                    ? isFr
                      ? 'Déclarer mon virement'
                      : 'Declare Bank Transfer'
                    : isFr
                    ? `Régler ${amountOriginal.toLocaleString('fr-FR')} ${effectiveCurrency}`
                    : `Pay ${amountOriginal.toLocaleString('en-US')} ${effectiveCurrency}`}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}


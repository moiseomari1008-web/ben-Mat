import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, FileUp, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import {
  ALL_33_SERVICES,
  DIASPORA_COUNTRIES,
  KINSHASA_COMMUNES,
  SERVICE_CATEGORIES,
  TIMEZONES,
} from '../data/catalog';
import { db, logFirestoreError, OperationType } from '../lib/firebase';
import { isValidEmail } from '../utils/urlSafety';

export function RequestFormPage() {
  const { language, selectedCategoryId, selectedServiceId, firebaseUser, userProfile, navigate } =
    useApp();
  const isFr = language === 'fr';

  const initialService = ALL_33_SERVICES.find((s) => s.id === selectedServiceId);
  const [categoryId, setCategoryId] = useState<string>(
    initialService?.categoryId ||
      (selectedCategoryId && selectedCategoryId !== 'all' ? selectedCategoryId : 'immobilier')
  );
  const [serviceId, setServiceId] = useState<string>(initialService ? initialService.id : 'suivi-chantier');
  const [description, setDescription] = useState('');
  const [commune, setCommune] = useState('Gombe');
  const [quartier, setQuartier] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent_48h'>('normal');
  const [clientName, setClientName] = useState(userProfile?.displayName || firebaseUser?.displayName || '');
  const [country, setCountry] = useState(userProfile?.country || 'Belgique');
  const [timezone, setTimezone] = useState(userProfile?.timezone || 'Europe/Brussels (UTC+1/+2)');
  const [clientEmail, setClientEmail] = useState(firebaseUser?.email || '');
  const [whatsapp, setWhatsapp] = useState(userProfile?.whatsapp || '');
  const [preferredContact, setPreferredContact] = useState<'whatsapp' | 'email' | 'phone'>('whatsapp');
  const [indicativeBudget, setIndicativeBudget] = useState('');
  const [attachmentNames, setAttachmentNames] = useState<string[]>([]);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdRef, setCreatedRef] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setClientName((prev) => prev || userProfile.displayName || '');
      setCountry((prev) => prev || userProfile.country || 'Belgique');
      setTimezone((prev) => prev || userProfile.timezone || 'Europe/Brussels (UTC+1/+2)');
      setWhatsapp((prev) => prev || userProfile.whatsapp || '');
    }
    if (firebaseUser?.email) {
      setClientEmail((prev) => prev || firebaseUser.email || '');
    }
  }, [userProfile, firebaseUser]);

  const servicesInCategory = ALL_33_SERVICES.filter((s) => s.categoryId === categoryId);

  const handleCategoryChange = (newCat: string) => {
    setCategoryId(newCat);
    const first = ALL_33_SERVICES.find((s) => s.categoryId === newCat);
    setServiceId(first ? first.id : 'autre');
  };

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setAttachmentNames(files.map((f) => `${f.name} (${Math.round(f.size / 1024)} Ko)`));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (description.trim().length < 10) {
      setError(isFr ? 'Merci de décrire votre besoin (minimum 10 caractères).' : 'Please describe your need (minimum 10 characters).');
      return;
    }
    if (quartier.trim().length < 2) {
      setError(isFr ? 'Merci de préciser le quartier ou l’adresse à Kinshasa (minimum 2 caractères).' : 'Please specify the district or location (min 2 characters).');
      return;
    }
    if (clientName.trim().length < 2 || !isValidEmail(clientEmail) || whatsapp.trim().length < 5) {
      setError(isFr ? 'Merci de renseigner votre nom complet, e-mail valide et numéro WhatsApp.' : 'Please provide your full name, valid email, and WhatsApp number.');
      return;
    }
    if (!privacyAccepted) {
      setError(
        isFr
          ? 'Veuillez accepter la politique de confidentialité pour envoyer votre demande.'
          : 'Please accept the privacy policy to submit your request.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
      const referenceCode = `BM-${new Date().getFullYear()}-${rand}`;
      const docId = `req_${Date.now()}_${rand.toLowerCase()}`;
      const selectedSvcObj = ALL_33_SERVICES.find((s) => s.id === serviceId);
      const serviceName =
        serviceId === 'autre'
          ? isFr
            ? 'Autre demande'
            : 'Other request'
          : selectedSvcObj
          ? isFr
            ? selectedSvcObj.nameFr
            : selectedSvcObj.nameEn
          : serviceId;

      const payload = {
        referenceCode,
        clientUid: firebaseUser ? firebaseUser.uid : '',
        categoryId,
        serviceId,
        serviceName,
        description: description.trim(),
        location: `${commune} — ${quartier.trim()}`,
        urgency,
        clientName: clientName.trim(),
        country,
        timezone,
        clientEmail: clientEmail.trim().toLowerCase(),
        whatsapp: whatsapp.trim(),
        preferredContact,
        privacyAccepted: true,
        indicativeBudget: indicativeBudget.trim(),
        attachmentNames: attachmentNames.join(', ').slice(0, 480),
        language,
        status: 'Nouvelle demande',
        assignedToUid: '',
        assignedToName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'requests', docId), payload);

      // Persist in-app team/admin notification for back-office management
      await addDoc(collection(db, 'notifications'), {
        audience: 'team',
        recipientUid: '',
        recipientEmail: 'moiseomari1008@gmail.com',
        type: 'new_request',
        category: 'request',
        relatedEntityId: docId,
        relatedTab: 'requests',
        title: `Nouvelle demande ${referenceCode} — ${serviceName}`.slice(0, 175),
        body: `${clientName.trim()} (${country}) · ${commune} — ${quartier.trim()} · ${urgency === 'urgent_48h' ? 'URGENT 48h' : 'Délai normal'}`.slice(0, 480),
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});

      // Dispatch email confirmation to client & alert to team
      const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => '') : '';
      await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          eventType: 'request_submitted',
          recipientEmail: clientEmail.trim(),
          subject: isFr
            ? `BEN-MAT SERVICES — Confirmation de demande ${referenceCode}`
            : `BEN-MAT SERVICES — Request Confirmation ${referenceCode}`,
          body: isFr
            ? `Bonjour ${clientName.trim()},\n\nVotre demande (${serviceName}) a bien été enregistrée sous le numéro de dossier ${referenceCode}.\nLieu : ${commune} — ${quartier.trim()}.\nNotre équipe étudie votre dossier et vous transmettra un devis personnalisé sous 24 heures (jours ouvrés).\n\nCordialement,\nBEN-MAT SERVICES — Au pays, en toute confiance`
            : `Hello ${clientName.trim()},\n\nYour request (${serviceName}) has been registered under file reference ${referenceCode}.\nLocation: ${commune} — ${quartier.trim()}.\nOur team will review your request and send a custom quote within 24 business hours.\n\nBest regards,\nBEN-MAT SERVICES`,
          notifyTeam: true,
          teamSubject: `[Nouvelle demande ${referenceCode}] ${serviceName} (${urgency === 'urgent_48h' ? 'URGENT 48h' : 'Normal'})`,
          teamBody: `Client : ${clientName.trim()} (${country})\nE-mail : ${clientEmail.trim()}\nWhatsApp : ${whatsapp.trim()}\nLieu : ${commune} — ${quartier.trim()}\nDescription : ${description.trim()}`,
        }),
      }).catch(() => {});

      setCreatedRef(referenceCode);
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, 'requests');
      setError(
        isFr
          ? 'Impossible d’enregistrer votre demande. Vérifiez les champs saisis et réessayez.'
          : 'Unable to save your request. Please check your entries and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdRef) {
    return (
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <p className="text-xs font-semibold text-[#A67E2E] mt-4">
            {isFr ? 'Dossier enregistré' : 'Request Registered'}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0B1D3A] mt-1">
            {isFr ? 'Votre demande a bien été transmise' : 'Your Request Has Been Submitted'}
          </h1>
          <div className="mt-5 inline-block px-5 py-3 bg-[#F8F9FB] border border-slate-200 rounded-lg">
            <span className="text-xs text-slate-500 block">
              {isFr ? 'Numéro de dossier unique' : 'Unique File Reference'}
            </span>
            <span className="font-mono-tabular text-xl font-bold text-[#0B1D3A]">{createdRef}</span>
          </div>
          <p className="text-sm text-slate-600 mt-5 leading-relaxed max-w-lg mx-auto">
            {isFr
              ? 'Un e-mail de confirmation vient d’être préparé à votre attention et notre équipe à Kinshasa et en Europe est alertée. Vous recevrez votre devis personnalisé sous 24 heures (jours ouvrés).'
              : 'A confirmation email has been triggered and our team in Kinshasa and Europe has been alerted. You will receive your personalized quote within 24 business hours.'}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => navigate('client-portal')}
                className="px-6 py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52]"
              >
                {isFr ? 'Suivre dans mon Espace Client' : 'Track in Client Portal'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="px-6 py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52]"
              >
                {isFr ? 'Créer / Ouvrir mon Espace Client' : 'Create / Open Client Account'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCreatedRef(null);
                setDescription('');
              }}
              className="px-5 py-3 border border-slate-200 text-sm font-semibold text-[#0B1D3A] rounded-lg hover:bg-slate-50"
            >
              {isFr ? 'Envoyer une autre demande' : 'Submit Another Request'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeCatBg = SERVICE_CATEGORIES.find((c) => c.id === categoryId)?.bgImage;

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-12">
      <div className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        {activeCatBg && (
          <>
            <img
              src={activeCatBg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-[0.42] brightness-[1.02] contrast-[1.03] pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/82 to-white/28 pointer-events-none"
            />
          </>
        )}
        <div className="relative z-10">
          <p className="text-xs font-semibold text-[#A67E2E]">
            {isFr ? 'Devis personnalisé sous 24 h ouvrées' : 'Custom quote within 24 business hours'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] mt-1">
            {isFr ? 'Faire une demande de service' : 'Submit a Service Request'}
          </h1>
          <p className="text-sm text-slate-700 mt-2 max-w-2xl">
            {isFr
              ? 'Vous ne payez rien à cette étape : décrivez votre besoin et recevez un devis clair distinguant honoraires et provision pour frais.'
              : 'No payment is required at this stage: describe your need and receive a clear quote separating fees and expense provisions.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-8">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Section 1: Service & Besoin */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
            {isFr ? '1. Objet de votre demande' : '1. Service & Scope'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Catégorie du service *' : 'Service Category *'}
              </label>
              <select
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0B1D3A]"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.number}. {isFr ? c.nameFr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Service souhaité *' : 'Desired Service *'}
              </label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0B1D3A]"
              >
                {servicesInCategory.map((s) => (
                  <option key={s.id} value={s.id}>
                    #{s.code} — {isFr ? s.nameFr : s.nameEn}
                  </option>
                ))}
                <option value="autre">{isFr ? 'Autre demande (préciser ci-dessous)' : 'Other request (specify below)'}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isFr ? 'Description détaillée du besoin *' : 'Detailed description of your need *'}
            </label>
            <textarea
              rows={5}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isFr
                  ? 'Précisez le contexte, ce que vous souhaitez faire vérifier ou réaliser, les personnes concernées...'
                  : 'Specify the context, what you want verified or accomplished, and any relevant contacts...'
              }
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Commune / Ville de la mission *' : 'Commune / City of mission *'}
              </label>
              <select
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0B1D3A]"
              >
                {KINSHASA_COMMUNES.map((cm) => (
                  <option key={cm} value={cm}>
                    {cm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Quartier / Repères précis *' : 'District / Specific Landmarks *'}
              </label>
              <input
                type="text"
                required
                value={quartier}
                onChange={(e) => setQuartier(e.target.value)}
                placeholder={isFr ? 'Ex. Quartier Joli Parc, avenue...' : 'e.g. Joli Parc district, street...'}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Délai souhaité *' : 'Desired Timeline *'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setUrgency('normal')}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                    urgency === 'normal'
                      ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {isFr ? 'Délai normal' : 'Standard'}
                </button>
                <button
                  type="button"
                  onClick={() => setUrgency('urgent_48h')}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                    urgency === 'urgent_48h'
                      ? 'bg-[#A67E2E] text-white border-[#A67E2E]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {isFr ? 'Urgent (sous 48 h)' : 'Urgent (within 48h)'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Budget indicatif (facultatif)' : 'Indicative budget (optional)'}
              </label>
              <input
                type="text"
                value={indicativeBudget}
                onChange={(e) => setIndicativeBudget(e.target.value)}
                placeholder={isFr ? 'Ex. 300 USD' : 'e.g. $300 USD'}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isFr
                ? 'Documents, titres fonciers, plans ou photos (facultatif)'
                : 'Documents, land titles, plans, or photos (optional)'}
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-4 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#C9A24D] bg-[#F8F9FB]">
              <FileUp className="w-4 h-4 text-[#A67E2E]" />
              <span className="text-xs font-medium text-slate-700">
                {attachmentNames.length > 0
                  ? attachmentNames.join(' · ')
                  : isFr
                  ? 'Sélectionner des fichiers justificatifs'
                  : 'Select supporting files'}
              </span>
              <input type="file" multiple onChange={handleFilesChange} className="hidden" />
            </label>
          </div>
        </div>

        {/* Section 2: Coordonnées client */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#0B1D3A]">
            {isFr ? '2. Vos coordonnées & préférences de contact' : '2. Your Details & Contact Preferences'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Nom complet *' : 'Full name *'}
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Pays de résidence *' : 'Country of residence *'}
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0B1D3A]"
              >
                {DIASPORA_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Fuseau horaire *' : 'Timezone *'}
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0B1D3A]"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Adresse e-mail *' : 'Email address *'}
              </label>
              <input
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Numéro WhatsApp *' : 'WhatsApp Number *'}
              </label>
              <input
                type="text"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+32 470 ..."
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isFr ? 'Moyen de contact préféré *' : 'Preferred contact method *'}
              </label>
              <select
                value={preferredContact}
                onChange={(e) => setPreferredContact(e.target.value as 'whatsapp' | 'email' | 'phone')}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0B1D3A]"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="email">{isFr ? 'E-mail' : 'Email'}</option>
                <option value="phone">{isFr ? 'Appel téléphonique' : 'Phone Call'}</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-3 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={privacyAccepted}
              onChange={(e) => setPrivacyAccepted(e.target.checked)}
              className="mt-1 rounded border-slate-300 text-[#0B1D3A]"
            />
            <span className="text-xs text-slate-600 leading-relaxed">
              {isFr
                ? 'J’accepte que mes informations et pièces jointes soient traitées de manière confidentielle par BEN-MAT SERVICES pour l’étude de ma demande (conformément à la politique de confidentialité et au RGPD).'
                : 'I agree that my details and attachments will be processed confidentially by BEN-MAT SERVICES to evaluate my request (in accordance with the Privacy Policy and GDPR).'}
            </span>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#A67E2E]" />
            <span>
              {isFr ? 'Dossier protégé · Réponse sous 24 h ouvrées' : 'Protected file · 24 business-hour reply'}
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-7 py-3.5 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52] transition-colors disabled:opacity-50"
          >
            {submitting
              ? isFr
                ? 'Enregistrement du dossier...'
                : 'Submitting request...'
              : isFr
              ? 'Envoyer ma demande de devis'
              : 'Submit Quote Request'}
          </button>
        </div>
      </form>
    </div>
  );
}

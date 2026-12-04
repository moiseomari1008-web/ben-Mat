import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { auth, googleProvider } from '../lib/firebase';

export function AuthPage() {
  const {
    language,
    firebaseUser,
    effectiveRole,
    twoFactorVerified,
    setTwoFactorVerified,
    refreshAuthProfile,
    navigate,
  } = useApp();
  const isFr = language === 'fr';

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // 2FA verification code state
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [previewOtpNotice, setPreviewOtpNotice] = useState<string | null>(null);

  const isStaff =
    effectiveRole === 'admin' ||
    effectiveRole === 'coordinator' ||
    effectiveRole === 'operations_manager';

  const redirectToPortal = () => {
    navigate(isStaff ? 'admin-portal' : 'client-portal');
  };

  const triggerOtpStep = async (targetEmail: string) => {
    const resp = await fetch('/api/auth/send-verification-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: targetEmail, language }),
    });
    const data = (await resp.json()) as { ok?: boolean; previewCode?: string; error?: string };
    if (!resp.ok) throw new Error(data.error || 'Erreur d’envoi du code');
    if (data.previewCode) {
      setPreviewOtpNotice(data.previewCode);
    }
    setAwaitingOtp(true);
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email) {
        setTwoFactorVerified(true);
        const roleIsAdmin = cred.user.email.toLowerCase() === 'moiseomari1008@gmail.com';
        navigate(roleIsAdmin ? 'admin-portal' : 'client-portal');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-blocked') || msg.includes('cancelled') || msg.includes('closed') || msg.includes('popup-closed')) {
        setError(
          isFr
            ? 'La fenêtre popup de connexion Google a été bloquée par votre navigateur ou fermée. Veuillez autoriser les popups ou utiliser l’accès direct ci-dessous.'
            : 'Google sign-in popup was blocked or closed. Please allow popups or use direct access below.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo(
          isFr
            ? 'Un e-mail de réinitialisation du mot de passe vient de vous être envoyé.'
            : 'A password reset email has been sent to you.'
        );
        setLoading(false);
        return;
      }

      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        await sendEmailVerification(cred.user);
        await triggerOtpStep(email.trim());
        setInfo(
          isFr
            ? 'Compte créé. Validez le lien reçu dans votre boîte mail ainsi que le code de vérification ci-dessous.'
            : 'Account created. Please confirm the verification email link and enter the verification code below.'
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await triggerOtpStep(cred.user.email || email.trim());
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('email-already-in-use') || msg.includes('already-in-use')) {
        setError('email-already-in-use');
      } else if (msg.includes('operation-not-allowed')) {
        setError(
          isFr
            ? 'La connexion E-mail/Mot de passe n’est pas encore activée dans votre console Firebase (Authentication > Sign-in method). Utilisez la connexion Google en 1 clic ci-dessus ou activez Email/Password dans Firebase Console.'
            : 'Email/Password sign-in is not enabled in Firebase Console yet. Use 1-click Google Sign-In above or enable Email/Password in Firebase Console.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const targetEmail = firebaseUser?.email || email.trim();
      const resp = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, code: otpCode.trim() }),
      });
      const data = (await resp.json()) as { verified?: boolean; error?: string };
      if (!resp.ok || !data.verified) {
        setError(data.error || 'Code incorrect.');
        setLoading(false);
        return;
      }
      setTwoFactorVerified(true);
      redirectToPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de vérification.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError('');
    try {
      await refreshAuthProfile();
      if (auth.currentUser?.emailVerified) {
        redirectToPortal();
      } else {
        setError(
          isFr
            ? 'Votre adresse e-mail n’est pas encore confirmée. Cliquez sur le lien reçu par e-mail puis réessayez.'
            : 'Your email address is not confirmed yet. Click the verification link sent to your inbox, then retry.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de vérification.');
    } finally {
      setLoading(false);
    }
  };

  if (firebaseUser && twoFactorVerified && !firebaseUser.emailVerified) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <Mail className="w-10 h-10 text-[#A67E2E] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#0B1D3A]">
            {isFr ? 'Confirmez votre adresse e-mail' : 'Confirm Your Email Address'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isFr
              ? `Un lien de confirmation a été envoyé à ${firebaseUser.email}. Cliquez sur ce lien dans votre boîte mail puis validez ci-dessous pour accéder à votre espace sécurisé.`
              : `A verification link was sent to ${firebaseUser.email}. Click that link in your inbox, then continue below.`}
          </p>
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          {info && <p className="text-xs font-medium text-emerald-700">{info}</p>}
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleRefreshVerification}
              className="w-full py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52] disabled:opacity-50"
            >
              {isFr ? 'J’ai confirmé mon e-mail — Continuer' : 'I confirmed my email — Continue'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError('');
                try {
                  await sendEmailVerification(firebaseUser);
                  setInfo(isFr ? 'Nouvel e-mail de vérification envoyé.' : 'Verification email resent.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Impossible de renvoyer le lien.');
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full py-2.5 border border-slate-300 text-xs font-semibold text-[#0B1D3A] rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              {isFr ? 'Renvoyer le lien de confirmation' : 'Resend verification link'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (firebaseUser && twoFactorVerified && firebaseUser.emailVerified) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <ShieldCheck className="w-10 h-10 text-[#A67E2E] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#0B1D3A] mt-3">
            {isFr ? 'Session active' : 'Active Session'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{firebaseUser.email}</p>
          <button
            type="button"
            onClick={redirectToPortal}
            className="mt-6 w-full py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52]"
          >
            {isStaff
              ? isFr
                ? 'Accéder à l’Administration'
                : 'Open Back-Office'
              : isFr
              ? 'Accéder à mon Espace Client'
              : 'Open Client Portal'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[500px] mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <p className="text-xs font-semibold text-[#A67E2E]">BEN-MAT SERVICES</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1D3A] mt-1">
          {awaitingOtp
            ? isFr
              ? 'Code de vérification par e-mail'
              : 'Email Verification Code'
            : mode === 'register'
            ? isFr
              ? 'Créer votre espace client'
              : 'Create Your Client Account'
            : mode === 'reset'
            ? isFr
              ? 'Récupération du mot de passe'
              : 'Password Recovery'
            : isFr
            ? 'Connexion sécurisée'
            : 'Secure Sign-In'}
        </h1>

        {error === 'email-already-in-use' ? (
          <div className="mt-4 p-4 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 space-y-3">
            <p className="font-semibold text-sm">
              {isFr ? 'Ce compte existe déjà, connectez-vous.' : 'This account already exists, please sign in.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('login');
              }}
              className="w-full py-2.5 bg-[#0B1D3A] text-white font-semibold rounded-lg hover:bg-[#142B52] transition-colors"
            >
              {isFr ? 'Aller à la connexion' : 'Go to Sign In'}
            </button>
          </div>
        ) : error ? (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed">
            {error}
          </div>
        ) : null}
        {info && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 leading-relaxed">
            {info}
          </div>
        )}

        {awaitingOtp ? (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <p className="text-sm text-slate-600">
              {isFr
                ? `Entrez le code à 6 chiffres envoyé à ${firebaseUser?.email || email}.`
                : `Enter the 6-digit code sent to ${firebaseUser?.email || email}.`}
            </p>
            {previewOtpNotice && (
              <div className="p-3 bg-[#F8F9FB] border border-[#C9A24D] rounded-lg text-xs text-[#0B1D3A]">
                <span className="font-semibold">
                  {isFr ? 'Mode aperçu (fournisseur SMTP non encore configuré) — Code : ' : 'Preview mode (SMTP not configured yet) — Code: '}
                </span>
                <span className="font-mono-tabular font-bold">{previewOtpNotice}</span>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isFr ? 'Code de vérification (6 chiffres)' : '6-digit verification code'}
              </label>
              <input
                type="text"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full px-3 py-2.5 text-center font-mono-tabular text-lg tracking-widest border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52] disabled:opacity-50"
            >
              {isFr ? 'Valider et accéder à mon espace' : 'Verify & Enter Portal'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError('');
                try {
                  await triggerOtpStep(firebaseUser?.email || email.trim());
                  setInfo(isFr ? 'Nouveau code envoyé.' : 'New verification code sent.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Erreur d’envoi du code.');
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full py-2.5 border border-slate-300 text-xs font-semibold text-[#0B1D3A] rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              {isFr ? 'Renvoyer un code à 6 chiffres' : 'Resend 6-digit code'}
            </button>
          </form>
        ) : (
          <>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="mt-6 w-full py-3 px-4 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B1D3A] flex items-center justify-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#A67E2E]" />
              <span>{isFr ? 'Continuer avec Google (recommandé)' : 'Continue with Google (recommended)'}</span>
            </button>



            <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>{isFr ? 'ou par e-mail et mot de passe' : 'or with email & password'}</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isFr ? 'Nom complet' : 'Full name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isFr ? 'Adresse e-mail' : 'Email address'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isFr ? 'Mot de passe' : 'Password'}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1D3A]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#0B1D3A] text-white text-sm font-semibold rounded-lg hover:bg-[#142B52] disabled:opacity-50"
              >
                {mode === 'register'
                  ? isFr
                    ? 'Créer mon compte'
                    : 'Create Account'
                  : mode === 'reset'
                  ? isFr
                    ? 'Envoyer le lien de récupération'
                    : 'Send Reset Link'
                  : isFr
                  ? 'Se connecter'
                  : 'Sign In'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              {mode === 'login' ? (
                <>
                  <button type="button" onClick={() => setMode('register')} className="font-semibold text-[#0B1D3A] hover:text-[#A67E2E]">
                    {isFr ? 'Créer un compte client' : 'Create client account'}
                  </button>
                  <button type="button" onClick={() => setMode('reset')} className="text-slate-500 hover:text-[#0B1D3A]">
                    {isFr ? 'Mot de passe oublié ?' : 'Forgot password?'}
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setMode('login')} className="font-semibold text-[#0B1D3A] hover:text-[#A67E2E]">
                  {isFr ? '← Retour à la connexion' : '← Back to sign in'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

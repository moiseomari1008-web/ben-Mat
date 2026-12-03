import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Une erreur inattendue est survenue.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed?.error) {
          friendly = `Accès ou opération refusée (${parsed.operationType || 'read'} sur ${parsed.path || 'donnée'}) : ${parsed.error}`;
        }
      } catch {
        // plain text error
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB] p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <p className="text-xs font-semibold tracking-wider text-[#A67E2E]">BEN-MAT SERVICES</p>
            <h1 className="text-2xl font-semibold text-[#0B1D3A] mt-2">
              Interruption momentanée de l’affichage
            </h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">{friendly}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 bg-[#0B1D3A] text-white text-sm font-medium rounded-lg hover:bg-[#142B52] transition-colors"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

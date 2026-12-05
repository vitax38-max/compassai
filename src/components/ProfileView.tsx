import { useState } from 'react';
import { BookMarked, FolderDown, Loader2, LogIn, LogOut, Settings, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { downloadFullAppSource, isOwnerAdmin } from '../services/adminExport';

export function ProfileView() {
  const {
    user,
    authError,
    signInWithGoogle,
    signOutUser,
    t,
    language,
    navigateTo,
    projects,
    chats,
    snippets,
    images,
  } = useWorkspace();

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const isOwner = isOwnerAdmin(user);

  const handleExportSource = async () => {
    if (!user || isExporting) return;
    setIsExporting(true);
    setExportError(null);
    try {
      await downloadFullAppSource(user);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export source code.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.nav.profile}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t.brandName} · {t.slogan}</p>
      </div>

      <section className="glass-panel rounded-3xl p-6 space-y-5">
        {user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-white/60"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[#168BCE]/15 text-[#168BCE] flex items-center justify-center">
                  <UserIcon className="w-7 h-7" />
                </div>
              )}
              <div>
                <h2 className="font-semibold text-base">{user.displayName || 'Creator'}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="glass-surface inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.auth.signOut}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">{t.auth.guestBanner}</p>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="compass-gradient-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium min-h-[44px]"
            >
              <LogIn className="w-4 h-4" />
              <span>{t.auth.signIn}</span>
            </button>
          </div>
        )}

        {authError && (
          <p className="text-xs text-red-600 dark:text-red-400">{authError}</p>
        )}
      </section>

      {isOwner && user && (
        <section className="glass-panel rounded-3xl p-5 border border-[#168BCE]/35 bg-gradient-to-br from-[#075B9E]/10 via-white/50 to-[#50DDE0]/10 dark:from-[#075B9E]/25 dark:via-slate-900/60 dark:to-[#50DDE0]/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#075B9E] dark:text-[#50DDE0]">
                <ShieldCheck className="w-4 h-4" />
                <span>{language === 'es' ? 'Acceso exclusivo de propietario' : 'Owner-Only Access'}</span>
              </div>
              <h2 className="text-sm font-semibold">
                {language === 'es' ? 'Descargar toda la aplicación (.zip)' : 'Download Full App Source (.zip)'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {language === 'es'
                  ? 'Exporta todo el código fuente de Compass AI (React, servidor Express y configuración) sin claves privadas para editarlo localmente.'
                  : 'Export the full Compass AI source tree (React, Express server, and config) without private secrets for local modification.'}
              </p>
            </div>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleExportSource()}
              className="compass-gradient-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium min-h-[44px] shrink-0 disabled:opacity-60"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FolderDown className="w-4 h-4" />
              )}
              <span>
                {isExporting
                  ? language === 'es'
                    ? 'Empaquetando...'
                    : 'Packaging...'
                  : language === 'es'
                    ? 'Descargar código completo (.zip)'
                    : 'Download Full Code (.zip)'}
              </span>
            </button>
          </div>
          {exportError && (
            <p className="text-xs text-red-600 dark:text-red-400">{exportError}</p>
          )}
        </section>
      )}

      {/* Workspace Summary */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.nav.projects}</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{projects.length}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.library.chats}</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{chats.length}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.library.code}</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{snippets.length}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.library.images}</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{images.length}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigateTo('library')}
          className="glass-panel rounded-2xl p-4 flex items-center gap-3 text-left hover:-translate-y-0.5 transition-all"
        >
          <BookMarked className="w-5 h-5 text-[#168BCE]" />
          <div>
            <p className="font-semibold text-sm">{t.nav.library}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.library.subtitle}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('settings')}
          className="glass-panel rounded-2xl p-4 flex items-center gap-3 text-left hover:-translate-y-0.5 transition-all"
        >
          <Settings className="w-5 h-5 text-[#168BCE]" />
          <div>
            <p className="font-semibold text-sm">{t.nav.settings}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.settings.subtitle}</p>
          </div>
        </button>
      </div>
    </div>
  );
}

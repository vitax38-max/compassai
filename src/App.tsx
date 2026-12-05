import { useState } from 'react';
import {
  BookMarked,
  Code2,
  Cpu,
  FolderDown,
  FolderKanban,
  Home,
  Image as ImageIcon,
  Layers,
  Loader2,
  LogIn,
  MessageSquare,
  PlusSquare,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { ChatView } from './components/ChatView';
import { CodeStudioView } from './components/CodeStudioView';
import { ImageStudioView } from './components/ImageStudioView';
import { AppBuilderView } from './components/AppBuilderView';
import { ProjectsView } from './components/ProjectsView';
import { LibraryView } from './components/LibraryView';
import { SettingsView } from './components/SettingsView';
import { CreateHubView } from './components/CreateHubView';
import { ProfileView } from './components/ProfileView';
import { AppSection, TEXT_MODELS } from './types';
import { downloadFullAppSource, isOwnerAdmin } from './services/adminExport';

function CompassShell() {
  const { user, signInWithGoogle, activeSection, navigateTo, t, language, preferredModel, setPreferredModel } =
    useWorkspace();
  const [isExportingSource, setIsExportingSource] = useState(false);
  const [exportBannerError, setExportBannerError] = useState<string | null>(null);
  const showOwnerExport = isOwnerAdmin(user);

  const handleOwnerExport = async () => {
    if (!user || isExportingSource) return;
    setIsExportingSource(true);
    setExportBannerError(null);
    try {
      await downloadFullAppSource(user);
    } catch (err) {
      setExportBannerError(err instanceof Error ? err.message : 'Export failed');
      setTimeout(() => setExportBannerError(null), 5000);
    } finally {
      setIsExportingSource(false);
    }
  };

  const desktopNav: { id: AppSection; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'chat', label: t.nav.chat, icon: MessageSquare },
    { id: 'code', label: t.nav.code, icon: Code2 },
    { id: 'image', label: t.nav.image, icon: ImageIcon },
    { id: 'builder', label: t.nav.builder, icon: Layers },
    { id: 'projects', label: t.nav.projects, icon: FolderKanban },
    { id: 'library', label: t.nav.library, icon: BookMarked },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const mobileTabs: { id: AppSection; label: string; icon: typeof Home; match: AppSection[] }[] = [
    { id: 'home', label: t.nav.home, icon: Home, match: ['home'] },
    { id: 'chat', label: t.nav.chat, icon: MessageSquare, match: ['chat'] },
    { id: 'create', label: t.nav.create, icon: PlusSquare, match: ['create', 'code', 'image', 'builder'] },
    { id: 'projects', label: t.nav.projects, icon: FolderKanban, match: ['projects', 'library'] },
    { id: 'profile', label: t.nav.profile, icon: UserIcon, match: ['profile', 'settings'] },
  ];

  const renderSection = () => {
    switch (activeSection) {
      case 'home':
        return <HomeView />;
      case 'chat':
        return <ChatView />;
      case 'code':
        return <CodeStudioView />;
      case 'image':
        return <ImageStudioView />;
      case 'builder':
        return <AppBuilderView />;
      case 'projects':
        return <ProjectsView />;
      case 'library':
        return <LibraryView />;
      case 'settings':
        return <SettingsView />;
      case 'create':
        return <CreateHubView />;
      case 'profile':
        return <ProfileView />;
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 shrink-0 p-4 sticky top-0 h-screen">
        <div className="glass-panel rounded-3xl flex flex-col h-full p-4 justify-between">
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="flex items-center gap-3 px-2 py-1 text-left w-full"
            >
              <img
                src="/assets/aistudio/file_000000009908820e9becdc255438edaa_42024c59.png"
                alt="Compass AI Logo"
                className="w-9 h-9 rounded-xl shadow-sm shrink-0"
              />
              <span className="font-display font-bold text-lg tracking-tight text-[#075B9E] dark:text-[#ECF7FF] whitespace-nowrap">
                {t.brandName}
              </span>
            </button>

            <nav className="space-y-1">
              {desktopNav.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-[#075B9E] to-[#168BCE] text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-white/40 dark:border-white/10">
            {user ? (
              <button
                type="button"
                onClick={() => navigateTo('profile')}
                className="w-full glass-surface rounded-2xl p-2.5 flex items-center gap-2.5 text-left hover:bg-white/80 dark:hover:bg-slate-800/70 transition-colors"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-[#168BCE]/15 text-[#168BCE] flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{user.displayName || 'Creator'}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="compass-gradient-btn w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-medium"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.auth.signIn}</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (3-zone compact contract) */}
        <header className="sticky top-0 z-30 px-3 sm:px-4 md:px-6 pt-3 pb-2">
          <div className="glass-panel rounded-2xl px-3 sm:px-4 min-h-[52px] py-1.5 flex items-center justify-between gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 min-w-0"
            >
              <img
                src="/assets/aistudio/file_000000009908820e9becdc255438edaa_42024c59.png"
                alt="Compass AI"
                className="w-7 h-7 rounded-lg md:hidden shrink-0"
              />
              <span className="font-display font-bold text-sm sm:text-base text-[#075B9E] dark:text-[#ECF7FF] truncate">
                {t.brandName}
              </span>
            </button>

            <div className="hidden xl:flex items-center gap-5 text-xs font-medium text-slate-600 dark:text-slate-300">
              {(['chat', 'code', 'image', 'builder'] as AppSection[]).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => navigateTo(sec)}
                  className={`hover:text-[#075B9E] dark:hover:text-[#50DDE0] transition-colors whitespace-nowrap shrink-0 ${
                    activeSection === sec ? 'text-[#168BCE] dark:text-[#50DDE0] font-semibold' : ''
                  }`}
                >
                  {t.nav[sec]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
              <label
                title={language === 'es' ? 'Cambiar modelo de IA' : 'Switch AI model'}
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl glass-surface text-xs font-medium min-h-[36px] shrink-0 border border-white/60 dark:border-white/10"
              >
                <Cpu className="w-3.5 h-3.5 text-[#168BCE] dark:text-[#50DDE0] shrink-0" />
                <select
                  aria-label={t.settings.aiModel}
                  value={preferredModel}
                  onChange={(e) => setPreferredModel(e.target.value)}
                  className="bg-transparent text-xs font-semibold outline-none cursor-pointer max-w-[112px] sm:max-w-[155px] dark:bg-slate-900"
                >
                  {TEXT_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              {showOwnerExport && (
                <button
                  type="button"
                  disabled={isExportingSource}
                  onClick={() => void handleOwnerExport()}
                  title={language === 'es' ? 'Descargar toda la aplicación (.zip)' : 'Download Full App Source (.zip)'}
                  aria-label={language === 'es' ? 'Descargar código completo' : 'Download full source'}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#168BCE]/15 hover:bg-[#168BCE]/25 text-[#075B9E] dark:text-[#50DDE0] text-xs font-medium transition-colors min-h-[36px] shrink-0 disabled:opacity-60"
                >
                  {isExportingSource ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FolderDown className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden xl:inline whitespace-nowrap">
                    {language === 'es' ? 'Descargar App' : 'Export ZIP'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigateTo('settings')}
                aria-label={t.nav.settings}
                className="hidden sm:flex p-2 rounded-xl hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors min-w-[38px] min-h-[38px] items-center justify-center shrink-0"
              >
                <Settings className="w-4 h-4" />
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => navigateTo('profile')}
                  aria-label={t.nav.profile}
                  className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl glass-surface hover:bg-white/80 dark:hover:bg-slate-800/70 transition-colors min-h-[38px] shrink-0"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Profile'}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span className="hidden md:inline text-xs font-medium max-w-[96px] truncate">
                    {user.displayName?.split(' ')[0] || t.nav.profile}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="compass-gradient-btn px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap min-h-[38px] shrink-0"
                >
                  {t.auth.signIn}
                </button>
              )}
            </div>
          </div>
          {exportBannerError && (
            <div className="mt-2 rounded-xl bg-red-500/15 border border-red-400/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {exportBannerError}
            </div>
          )}
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 md:px-6 pt-3 pb-24 md:pb-6 max-w-7xl w-full mx-auto">
          {renderSection()}
        </main>
      </div>

      {/* Mobile 5-Section Bottom Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-panel border-t border-white/60 dark:border-white/10 h-14 px-2"
      >
        <div className="grid grid-cols-5 h-full items-center">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.match.includes(activeSection);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active
                    ? 'text-[#075B9E] dark:text-[#50DDE0] font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-none whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <CompassShell />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}

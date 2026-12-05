import { useState } from 'react';
import {
  CheckCircle2,
  FolderDown,
  Globe,
  Loader2,
  Moon,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { COMPASS_VOICES, TEXT_MODELS } from '../types';
import { downloadFullAppSource, isOwnerAdmin } from '../services/adminExport';
import { compassVoicePlayer } from '../services/ttsClient';

export function SettingsView() {
  const {
    user,
    t,
    theme,
    setTheme,
    language,
    setLanguage,
    preferredModel,
    setPreferredModel,
    preferredVoice,
    setPreferredVoice,
    autoSpeakReplies,
    setAutoSpeakReplies,
    health,
    clearChats,
    chats,
  } = useWorkspace();

  const [confirmClear, setConfirmClear] = useState(false);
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
    <div className="space-y-5 max-w-3xl pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.settings.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t.settings.subtitle}</p>
      </div>

      {/* Theme & Language */}
      <section className="glass-panel rounded-3xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">{t.settings.appearance}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Glassmorphic light or deep ocean dark surface</p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl glass-surface w-fit">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                theme === 'light' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{t.settings.lightMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                theme === 'dark' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{t.settings.darkMode}</span>
            </button>
          </div>
        </div>

        <div className="border-t border-white/40 dark:border-white/10 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">{t.settings.language}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'es' ? 'Idioma de la interfaz y respuestas de Compass AI' : 'Interface & Compass AI output language'}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl glass-surface w-fit">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                language === 'en' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>English</span>
            </button>
            <button
              type="button"
              onClick={() => setLanguage('es')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                language === 'es' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Español</span>
            </button>
          </div>
        </div>
      </section>

      {/* AI Model Selection */}
      <section className="glass-panel rounded-3xl p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">{t.settings.aiModel}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'es'
              ? 'Todos los motores son 100% gratuitos. Usa Compass Auto para alternar entre Compass High, Pulse y Deep según tu tarea o si alcanzas un límite temporal.'
              : 'All engines are 100% free. Use Compass Auto to switch between Compass High, Pulse, and Deep based on your task or temporary limits.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TEXT_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPreferredModel(m.id)}
              className={`rounded-2xl p-3.5 text-left transition-all border ${
                preferredModel === m.id
                  ? 'border-[#168BCE] bg-[#168BCE]/10'
                  : 'border-white/50 dark:border-white/10 glass-surface hover:bg-white/75 dark:hover:bg-slate-800/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-xs">{m.label}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{m.tier}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{m.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Compass TTS Voices */}
      <section className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">
              {language === 'es' ? 'Voces TTS de Compass AI' : 'Compass AI TTS Voices'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'es'
                ? 'Elige la voz con la que Compass AI responde en voz alta y activa el modo manos libres.'
                : 'Choose the voice Compass AI uses when speaking aloud and toggle hands-free voice replies.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void compassVoicePlayer.speak(
                'settings_preview',
                language === 'es'
                  ? 'Hola, soy Compass AI. Tus ideas, tu dirección. Estoy lista para conversar por voz contigo.'
                  : 'Hello, I am Compass AI. Your ideas, your direction. I am ready to talk with you by voice.',
                { voice: preferredVoice, language }
              )
            }
            className="compass-gradient-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{language === 'es' ? 'Probar voz' : 'Test Voice'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {COMPASS_VOICES.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setPreferredVoice(v.id)}
              className={`rounded-2xl p-3 text-left transition-all border ${
                preferredVoice === v.id
                  ? 'border-[#168BCE] bg-[#168BCE]/10'
                  : 'border-white/50 dark:border-white/10 glass-surface hover:bg-white/75 dark:hover:bg-slate-800/70'
              }`}
            >
              <p className="font-semibold text-xs">{v.label}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {language === 'es' ? v.toneEs : v.toneEn}
              </p>
            </button>
          ))}
        </div>

        <div className="glass-surface rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-medium">
              {language === 'es' ? 'Responder automáticamente por voz en Chat' : 'Auto-speak AI replies in Chat'}
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              {language === 'es'
                ? 'Cuando está activo, cada respuesta se lee automáticamente y el micrófono envía al terminar.'
                : 'When enabled, AI replies play automatically and voice dictation sends right away.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAutoSpeakReplies(!autoSpeakReplies)}
            className={`px-3.5 py-1.5 rounded-xl font-semibold transition-colors shrink-0 ${
              autoSpeakReplies ? 'bg-[#168BCE] text-white' : 'glass-surface text-slate-600 dark:text-slate-300'
            }`}
          >
            {autoSpeakReplies
              ? language === 'es'
                ? 'Activado'
                : 'Enabled'
              : language === 'es'
                ? 'Desactivado'
                : 'Off'}
          </button>
        </div>
      </section>

      {/* API & Backend Configuration Status (Read-Only, Secrets Stay Server-Side) */}
      <section className="glass-panel rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-[#168BCE]" />
          <h2 className="text-sm font-semibold">{t.settings.apiStatus}</h2>
        </div>

        <div className="glass-surface rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-medium">
              {language === 'es' ? 'Motor Principal (Compass High)' : 'Primary Engine (Compass High)'}
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              {language === 'es'
                ? 'Las credenciales del servidor permanecen protegidas en variables seguras del backend.'
                : 'Engine credentials are stored securely on the server via environment secrets.'}
            </p>
          </div>
          {health?.geminiConfigured ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              <span>{language === 'es' ? 'Conectado' : 'Connected'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium shrink-0">
              <XCircle className="w-4 h-4" />
              <span>{language === 'es' ? 'Modo respaldo' : 'Fallback Mode'}</span>
            </span>
          )}
        </div>

        <div className="glass-surface rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-medium">
              {language === 'es'
                ? 'Motores Alternativos (Compass Pulse & Deep)'
                : 'Alternate Engines (Compass Pulse & Deep)'}
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              {health?.hfConfigured
                ? language === 'es'
                  ? 'Compass Deep y Compass Pulse están listos para respaldo automático 100% gratuito.'
                  : 'Compass Deep and Compass Pulse are configured for 100% free automatic failover.'
                : language === 'es'
                  ? 'Compass Pulse está activo sin clave; configura HF_TOKEN opcional en secretos para potenciar Compass Deep.'
                  : 'Compass Pulse is active with no key required; add optional HF_TOKEN in secrets to boost Compass Deep.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>{health?.hfConfigured ? 'Pulse + Deep Ready' : 'Pulse Ready'}</span>
          </span>
        </div>

        <div className="glass-surface rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-medium inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#168BCE]" />
              <span>{language === 'es' ? 'Escudo de Seguridad Compass' : 'Compass Safety Shield'}</span>
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              {language === 'es'
                ? 'Filtrado estricto de contenido, protección contra inyección de instrucciones, límites de uso y vistas previas aisladas.'
                : 'Strict content filtering, prompt-injection protection, rate limiting, and isolated code previews.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>{language === 'es' ? 'Activo' : 'Active'}</span>
          </span>
        </div>
      </section>

      {isOwner && user && (
        <section className="glass-panel rounded-3xl p-5 border border-[#168BCE]/35 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#075B9E] dark:text-[#50DDE0]">
                <ShieldCheck className="w-4 h-4" />
                <span>{language === 'es' ? 'Propietario verificado' : 'Verified Owner'}</span>
              </div>
              <h2 className="text-sm font-semibold">
                {language === 'es' ? 'Exportar toda la aplicación (.zip)' : 'Export Full Application (.zip)'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {language === 'es'
                  ? 'Descarga todo el código fuente de Compass AI (excluye secretos .env y dependencias pesadas) para modificarlo y ejecutarlo en tu equipo.'
                  : 'Download the complete Compass AI source code (excludes .env secrets and heavy build artifacts) to modify locally.'}
              </p>
            </div>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleExportSource()}
              className="compass-gradient-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium min-h-[44px] shrink-0 disabled:opacity-60"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderDown className="w-4 h-4" />}
              <span>
                {isExporting
                  ? language === 'es'
                    ? 'Empaquetando...'
                    : 'Packaging...'
                  : language === 'es'
                    ? 'Descargar código completo'
                    : 'Download Full Source'}
              </span>
            </button>
          </div>
          {exportError && <p className="text-xs text-red-600 dark:text-red-400">{exportError}</p>}
        </section>
      )}

      {/* History Management */}
      <section className="glass-panel rounded-3xl p-5 space-y-3">
        <h2 className="text-sm font-semibold">{t.settings.historyMgmt}</h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {chats.length} saved conversations in your workspace
          </p>
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void clearChats();
                  setConfirmClear(false);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-red-600 text-white"
              >
                Confirm Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="glass-surface px-3 py-2 rounded-xl text-xs"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={chats.length === 0}
              onClick={() => setConfirmClear(true)}
              className="glass-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 disabled:opacity-45"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.settings.clearChats}</span>
            </button>
          )}
        </div>
      </section>

      {/* About Compass AI */}
      <section className="glass-panel rounded-3xl p-5 flex items-center gap-4">
        <img
          src="/assets/aistudio/file_000000009908820e9becdc255438edaa_42024c59.png"
          alt="Compass AI"
          className="w-12 h-12 rounded-2xl shadow-sm shrink-0"
        />
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold">{t.settings.aboutTitle}</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t.brandName} · {t.slogan}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {t.settings.version}
          </p>
        </div>
      </section>
    </div>
  );
}

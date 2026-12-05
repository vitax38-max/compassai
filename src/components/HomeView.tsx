import React, { useState } from 'react';
import {
  ArrowRight,
  Code2,
  Compass,
  Dices,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { AnimatedCompass } from './AnimatedCompass';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { compassVoicePlayer } from '../services/ttsClient';
import { AppSection } from '../types';

const RANDOM_IDEAS = {
  es: [
    { studio: 'chat' as AppSection, prompt: 'Crea una ventana interactiva con un sintetizador de música lo-fi y visualizador de ondas' },
    { studio: 'builder' as AppSection, prompt: 'Construye un tablero Pomodoro con estadísticas semanales, sonidos suaves y lista de tareas' },
    { studio: 'code' as AppSection, prompt: 'Escribe una calculadora científica interactiva en HTML, CSS y JavaScript con historial' },
    { studio: 'image' as AppSection, prompt: 'Una brújula cristalina flotando sobre un océano bioluminiscente al amanecer' },
    { studio: 'chat' as AppSection, prompt: 'Crea una ventana interactiva con un simulador de sistema solar en 2D con velocidades reales' },
  ],
  en: [
    { studio: 'chat' as AppSection, prompt: 'Create an interactive window with a lo-fi music synthesizer and wave visualizer' },
    { studio: 'builder' as AppSection, prompt: 'Build a Pomodoro productivity dashboard with weekly stats, calm chimes, and task list' },
    { studio: 'code' as AppSection, prompt: 'Write an interactive scientific calculator in HTML, CSS, and JavaScript with history' },
    { studio: 'image' as AppSection, prompt: 'A crystalline glass compass floating above a bioluminescent ocean at sunrise' },
    { studio: 'chat' as AppSection, prompt: 'Create an interactive window featuring a 2D solar system orbit simulator with speed controls' },
  ],
};

export function HomeView() {
  const { t, language, projects, launchWithPrompt, navigateTo, setActiveProjectId, user, signInWithGoogle } =
    useWorkspace();
  const [prompt, setPrompt] = useState('');
  const [targetStudio, setTargetStudio] = useState<AppSection>('chat');

  const voiceInput = useVoiceInput({
    language,
    onStartListening: () => compassVoicePlayer.stop(),
    onTranscript: (transcript) => {
      setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned) return;
    launchWithPrompt(targetStudio, cleaned);
  };

  const handleRandomIdea = () => {
    const pool = RANDOM_IDEAS[language === 'es' ? 'es' : 'en'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setPrompt(pick.prompt);
    setTargetStudio(pick.studio);
  };

  const compassDirections = [
    {
      point: 'N',
      title: language === 'es' ? 'Norte · Explorar' : 'North · Explore',
      subtitle: language === 'es' ? 'Ventanas interactivas, búsqueda web e ideas' : 'Interactive windows, web search & ideas',
      studio: 'chat' as AppSection,
      samplePrompt:
        language === 'es'
          ? 'Crea una ventana interactiva con un planificador visual de metas semanales'
          : 'Create an interactive window with a visual weekly goal planner',
      accent: 'from-[#075B9E] to-[#168BCE]',
      icon: MessageSquare,
    },
    {
      point: 'E',
      title: language === 'es' ? 'Este · Construir App' : 'East · Build App',
      subtitle: language === 'es' ? 'Proyectos completos listos para editar y exportar' : 'Full multi-file projects ready to edit & zip',
      studio: 'builder' as AppSection,
      samplePrompt:
        language === 'es'
          ? 'App de finanzas personales con gráficas de gastos e ingresos y modo oscuro'
          : 'Personal finance tracker app with income/expense charts and dark mode',
      accent: 'from-[#0F76B8] to-[#2ABBD4]',
      icon: Layers,
    },
    {
      point: 'S',
      title: language === 'es' ? 'Sur · Código Vivo' : 'South · Live Code',
      subtitle: language === 'es' ? 'Genera, diagnostica y previsualiza código' : 'Generate, diagnose, fix & preview code',
      studio: 'code' as AppSection,
      samplePrompt:
        language === 'es'
          ? 'Juego retro de Snake en HTML y JavaScript con marcador y niveles de velocidad'
          : 'Retro Snake game in HTML & JavaScript with scoreboard and speed levels',
      accent: 'from-[#168BCE] to-[#36CBD8]',
      icon: Code2,
    },
    {
      point: 'O',
      title: language === 'es' ? 'Oeste · Estudio Visual' : 'West · Visual Studio',
      subtitle: language === 'es' ? 'Imágenes AI, vectores SVG y fotos reales' : 'AI art, SVG vectors & real web photos',
      studio: 'image' as AppSection,
      samplePrompt:
        language === 'es'
          ? 'Paisaje futurista de cristal sobre el océano con luz turquesa minimalista'
          : 'Minimalist glass futuristic ocean sanctuary illuminated in turquoise light',
      accent: 'from-[#2ABBD4] to-[#50DDE0]',
      icon: ImageIcon,
    },
  ];

  const quickAccessCards = [
    {
      id: 'chat' as AppSection,
      title: t.nav.chat,
      desc: t.home.cards.chatDesc,
      icon: MessageSquare,
      accent: 'from-[#075B9E] to-[#168BCE]',
    },
    {
      id: 'code' as AppSection,
      title: t.nav.code,
      desc: t.home.cards.codeDesc,
      icon: Code2,
      accent: 'from-[#168BCE] to-[#2ABBD4]',
    },
    {
      id: 'image' as AppSection,
      title: t.nav.image,
      desc: t.home.cards.imageDesc,
      icon: ImageIcon,
      accent: 'from-[#2ABBD4] to-[#50DDE0]',
    },
    {
      id: 'builder' as AppSection,
      title: t.nav.builder,
      desc: t.home.cards.builderDesc,
      icon: Layers,
      accent: 'from-[#075B9E] to-[#50DDE0]',
    },
  ];

  const recentProjects = projects.slice(0, 4);

  return (
    <div className="space-y-8 pb-8">
      {!user && (
        <div className="glass-surface rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-700 dark:text-slate-200">{t.auth.guestBanner}</p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="compass-gradient-btn px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-all"
          >
            {t.auth.signIn}
          </button>
        </div>
      )}

      {/* Hero Section with Animated Compass & Central Instruction Bar */}
      <section className="glass-panel rounded-3xl px-5 py-8 md:px-10 md:py-11 text-center space-y-6">
        <div className="flex justify-center">
          <AnimatedCompass size={108} />
        </div>

        <div className="space-y-2 max-w-2xl mx-auto">
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-[#075B9E] dark:text-[#ECF7FF] text-balance">
            {t.home.greeting}
          </h1>
          <p className="text-base md:text-lg text-slate-600 dark:text-slate-300">
            {t.home.subtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-3">
          <div className="glass-input rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-sm">
            <div className="flex items-center flex-1 min-w-0 gap-1">
              <input
                type="text"
                value={
                  voiceInput.isListening && voiceInput.interimText
                    ? prompt.trim()
                      ? `${prompt.trim()} ${voiceInput.interimText}`
                      : voiceInput.interimText
                    : prompt
                }
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={t.home.placeholder}
                className="flex-1 min-w-0 w-full bg-transparent px-2.5 sm:px-3 py-2.5 text-sm md:text-base outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              {voiceInput.supported && (
                <button
                  type="button"
                  disabled={voiceInput.isTranscribing}
                  onClick={voiceInput.toggle}
                  title={
                    voiceInput.isListening
                      ? language === 'es'
                        ? 'Detener dictado'
                        : 'Stop dictation'
                      : language === 'es'
                        ? 'Dictar por voz'
                        : 'Voice dictation'
                  }
                  aria-label={language === 'es' ? 'Dictar por voz' : 'Voice dictation'}
                  className={`p-2 rounded-xl transition-colors shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center ${
                    voiceInput.isListening
                      ? 'bg-red-500/15 text-red-600 dark:text-red-400 animate-pulse'
                      : 'text-slate-500 hover:text-[#168BCE] dark:text-slate-300'
                  }`}
                >
                  {voiceInput.isTranscribing ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#168BCE]" />
                  ) : voiceInput.isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleRandomIdea}
                title={language === 'es' ? 'Idea al azar' : 'Random idea'}
                className="p-2 rounded-xl text-slate-500 hover:text-[#168BCE] dark:text-slate-300 transition-colors shrink-0 inline-flex items-center gap-1 text-xs font-medium min-h-[40px]"
              >
                <Dices className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline whitespace-nowrap">{language === 'es' ? 'Idea al azar' : 'Surprise'}</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={!prompt.trim()}
              className="compass-gradient-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all disabled:opacity-45 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <span>{t.home.send}</span>
              <Send className="w-4 h-4" />
            </button>
          </div>

          {(voiceInput.isListening || voiceInput.isTranscribing || voiceInput.voiceError) && (
            <div
              className={`rounded-xl px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 text-left ${
                voiceInput.voiceError
                  ? 'bg-red-500/10 border border-red-400/35 text-red-700 dark:text-red-300'
                  : 'glass-surface border border-sky-500/25 text-[#075B9E] dark:text-[#B7F3F5]'
              }`}
            >
              <span>
                {voiceInput.voiceError
                  ? voiceInput.voiceError
                  : voiceInput.isTranscribing
                    ? language === 'es'
                      ? 'Transcribiendo tu voz...'
                      : 'Transcribing your voice...'
                    : voiceInput.mode === 'recorder'
                      ? language === 'es'
                        ? `Grabando audio (${voiceInput.recordingSeconds}s) · Habla y toca el micrófono de nuevo para transcribir`
                        : `Recording audio (${voiceInput.recordingSeconds}s) · Speak and tap mic again to transcribe`
                      : voiceInput.interimText
                        ? `${language === 'es' ? 'Escuchando' : 'Listening'}: "${voiceInput.interimText}"`
                        : language === 'es'
                          ? 'Escuchando en vivo... habla ahora (toca el micrófono para terminar)'
                          : 'Listening live... speak now (tap mic to stop)'}
              </span>
              {voiceInput.isListening && (
                <button
                  type="button"
                  onClick={voiceInput.stop}
                  className="px-2.5 py-1 rounded-lg bg-[#168BCE] text-white font-medium shrink-0"
                >
                  {language === 'es' ? 'Detener' : 'Stop'}
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {(['chat', 'code', 'image', 'builder'] as AppSection[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTargetStudio(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  targetStudio === mode
                    ? 'bg-[#168BCE] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60'
                }`}
              >
                {t.nav[mode]}
              </button>
            ))}
          </div>
        </form>
      </section>

      {/* 4 Compass Directions ("Explorar por Rumbo") */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#168BCE] dark:text-[#50DDE0]" />
            <h2 className="text-lg font-semibold tracking-tight">
              {language === 'es' ? 'Explorar por Rumbo' : 'Compass Directions'}
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'es' ? 'Lanza un flujo completo en 1 clic' : 'Launch a complete workflow in 1 click'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {compassDirections.map((dir) => {
            const Icon = dir.icon;
            return (
              <button
                key={dir.point}
                type="button"
                onClick={() => launchWithPrompt(dir.studio, dir.samplePrompt)}
                className="glass-panel rounded-2xl p-4 text-left group hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${dir.accent} text-white flex items-center justify-center font-bold text-sm shadow-sm`}>
                    {dir.point}
                  </div>
                  <Icon className="w-4 h-4 text-slate-400 group-hover:text-[#168BCE] dark:group-hover:text-[#50DDE0] transition-colors" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold text-sm">{dir.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{dir.subtitle}</p>
                </div>
                <div className="text-[11px] font-medium text-[#168BCE] dark:text-[#50DDE0] inline-flex items-center gap-1 pt-1">
                  <span>{language === 'es' ? 'Probar rumbo' : 'Try direction'}</span>
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Access Studios */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">{t.home.quickAccess}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickAccessCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => navigateTo(card.id)}
                className="glass-panel rounded-2xl p-5 text-left group hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-4 min-h-[144px]"
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.accent} text-white flex items-center justify-center shadow-sm`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-base">{card.title}</h3>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#168BCE] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">{t.home.recentProjects}</h2>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={() => navigateTo('projects')}
              className="text-xs font-medium text-[#168BCE] dark:text-[#50DDE0] hover:underline whitespace-nowrap"
            >
              {t.nav.projects}
            </button>
          )}
        </div>

        {recentProjects.length === 0 ? (
          <div className="glass-surface rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-[#168BCE] dark:text-[#50DDE0] flex items-center justify-center shrink-0">
                <FolderKanban className="w-5 h-5" />
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{t.home.noProjects}</p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('builder')}
              className="compass-gradient-btn px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0"
            >
              {t.home.createFirst}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentProjects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => {
                  setActiveProjectId(project.id);
                  navigateTo('builder');
                }}
                className="glass-panel rounded-2xl p-5 text-left hover:-translate-y-0.5 transition-all space-y-3"
              >
                <div className="space-y-1">
                  <h3 className="font-semibold text-sm truncate">{project.name}</h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                    <span>{project.projectType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.fileCount} {t.projects.filesCount}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {project.description}
                </p>
                <div className="text-xs font-medium text-[#168BCE] dark:text-[#50DDE0] inline-flex items-center gap-1">
                  <span>{t.home.openProject}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

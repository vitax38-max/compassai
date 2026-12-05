import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Bug,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  Save,
  Wand2,
  Wrench,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { callCodeStudio } from '../services/geminiClient';
import { saveCodeSnippet } from '../services/firestoreStore';
import { CodeIssue, ProjectFile, TEXT_MODELS } from '../types';
import { CodeBlock } from './CodeBlock';
import { PreviewSandbox } from './PreviewSandbox';

const LANGUAGES = ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'Python', 'Java', 'Kotlin', 'SQL', 'Rust', 'Go', 'Other'] as const;

const EXT_MAP: Record<string, string> = {
  html: 'html',
  css: 'css',
  javascript: 'js',
  typescript: 'ts',
  python: 'py',
  java: 'java',
  kotlin: 'kt',
  sql: 'sql',
  rust: 'rs',
  go: 'go',
};

export function CodeStudioView() {
  const {
    user,
    t,
    language: uiLang,
    preferredModel,
    setPreferredModel,
    snippets,
    setSnippets,
    activeSnippetId,
    setActiveSnippetId,
    pendingPrompt,
    setPendingPrompt,
    activeSection,
    logDownload,
  } = useWorkspace();

  const [prompt, setPrompt] = useState('');
  const [selectedLang, setSelectedLang] = useState<string>('TypeScript');
  const [customLang, setCustomLang] = useState('');
  const [title, setTitle] = useState('Untitled Snippet');
  const [code, setCode] = useState('');
  const [explanation, setExplanation] = useState('');
  const [issues, setIssues] = useState<CodeIssue[]>([]);
  const [viewMode, setViewMode] = useState<'highlighted' | 'edit' | 'preview'>('highlighted');
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [lastUsedModel, setLastUsedModel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const effectiveLang = selectedLang === 'Other' ? (customLang.trim() || 'Text') : selectedLang;

  useEffect(() => {
    if (activeSnippetId) {
      const found = snippets.find((s) => s.id === activeSnippetId);
      if (found) {
        setTitle(found.title);
        setPrompt(found.prompt);
        setCode(found.code);
        setExplanation(found.notes || '');
        if (LANGUAGES.includes(found.language as (typeof LANGUAGES)[number])) {
          setSelectedLang(found.language);
        } else {
          setSelectedLang('Other');
          setCustomLang(found.language);
        }
      }
    }
  }, [activeSnippetId, snippets]);

  useEffect(() => {
    if (activeSection === 'code' && pendingPrompt.trim()) {
      const p = pendingPrompt.trim();
      setPendingPrompt('');
      setPrompt(p);
      void runCodeAction('generate', p);
    }
  }, [activeSection, pendingPrompt]);

  const canPreviewInBrowser = useMemo(() => {
    const l = effectiveLang.toLowerCase();
    return l === 'html' || l === 'css' || l === 'javascript';
  }, [effectiveLang]);

  const previewFiles: ProjectFile[] = useMemo(() => {
    const l = effectiveLang.toLowerCase();
    if (l === 'html') {
      return [{ id: 'preview', path: 'index.html', language: 'html', content: code }];
    }
    if (l === 'css') {
      return [
        {
          id: 'preview-html',
          path: 'index.html',
          language: 'html',
          content: `<!doctype html><html><head><style>${code}</style></head><body style="font-family:sans-serif;padding:24px"><div class="card preview-box"><h1>CSS Preview</h1><p>Interactive preview container for your stylesheet.</p><button class="btn">Primary Action</button></div></body></html>`,
        },
      ];
    }
    if (l === 'javascript') {
      return [
        {
          id: 'preview-js',
          path: 'index.html',
          language: 'html',
          content: `<!doctype html><html><head><style>body{font-family:system-ui,sans-serif;padding:20px;color:#0f172a}pre{background:#f1f5f9;padding:12px;border-radius:10px}</style></head><body><div id="app"></div><pre id="console"></pre><script>const logEl=document.getElementById('console');const origLog=console.log;console.log=(...a)=>{origLog(...a);logEl.textContent+=a.map(x=>typeof x==='object'?JSON.stringify(x,null,2):String(x)).join(' ')+'\\n';};${code}</script></body></html>`,
        },
      ];
    }
    return [];
  }, [code, effectiveLang]);

  const runCodeAction = async (
    action: 'generate' | 'improve' | 'diagnose' | 'fix',
    overridePrompt?: string,
    errorCtx?: string
  ) => {
    const effectivePrompt = (overridePrompt ?? prompt).trim() || `${action} ${effectiveLang} code`;
    if (action === 'generate' && !effectivePrompt) return;
    if (action !== 'generate' && !code.trim()) {
      setError('Generate or paste code first before running this action.');
      return;
    }

    setError(null);
    setLoadingAction(action);
    try {
      const res = await callCodeStudio({
        action,
        prompt: effectivePrompt,
        language: effectiveLang,
        existingCode: code,
        errorContext: errorCtx,
        model: preferredModel,
        outputLanguage: uiLang,
      });

      setTitle(res.title);
      if (res.model) setLastUsedModel(res.model);
      if (action !== 'diagnose' && res.code) {
        setCode(res.code);
      }
      setExplanation(res.explanation);
      setIssues(res.detectedIssues || []);
      if (action !== 'diagnose') {
        setViewMode('highlighted');
      }

      if (user && res.code) {
        const saved = await saveCodeSnippet(user.uid, {
          id: activeSnippetId || undefined,
          title: res.title,
          prompt: effectivePrompt,
          language: effectiveLang,
          code: action === 'diagnose' ? code : res.code,
          notes: res.explanation,
          model: res.model,
        });
        setActiveSnippetId(saved.id);
        setSnippets((prev) => {
          const exists = prev.some((s) => s.id === saved.id);
          return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code Studio request failed.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSaveManual = async () => {
    if (!user || !code.trim()) return;
    const saved = await saveCodeSnippet(user.uid, {
      id: activeSnippetId || undefined,
      title: title || `${effectiveLang} Snippet`,
      prompt: prompt || 'Manual edit',
      language: effectiveLang,
      code,
      notes: explanation,
      model: preferredModel,
    });
    setActiveSnippetId(saved.id);
    setSnippets((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleDownload = async () => {
    if (!code.trim()) return;
    const ext = EXT_MAP[effectiveLang.toLowerCase()] || 'txt';
    const fileName = `${(title || 'snippet').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    await logDownload(title || fileName, fileName, 'code', activeSnippetId || 'local');
  };

  const handleCopy = async () => {
    if (!code.trim()) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.code.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t.code.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface text-xs font-medium">
            <Bot className="w-3.5 h-3.5 text-[#168BCE] dark:text-[#50DDE0]" />
            <select
              aria-label={t.settings.aiModel}
              value={preferredModel}
              onChange={(e) => setPreferredModel(e.target.value)}
              className="bg-transparent text-xs font-semibold outline-none cursor-pointer dark:bg-slate-900"
            >
              {TEXT_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          {lastUsedModel && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 px-2.5 py-1 rounded-lg glass-surface">
              {lastUsedModel}
            </span>
          )}
          {user && code.trim() && (
            <button
              type="button"
              onClick={() => void handleSaveManual()}
              className="glass-surface inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors"
            >
              {savedFlag ? <Check className="w-4 h-4 text-emerald-500" /> : <Save className="w-4 h-4" />}
              <span>{savedFlag ? 'Saved' : t.code.save}</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls Panel */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">{t.code.language}</label>
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="w-full glass-input rounded-xl px-3 py-2.5 text-sm outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
            {selectedLang === 'Other' && (
              <input
                type="text"
                value={customLang}
                onChange={(e) => setCustomLang(e.target.value)}
                placeholder="e.g. C++, Dart, PHP"
                className="w-full glass-input rounded-xl px-3 py-2 text-xs outline-none mt-1.5"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Instruction</label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t.code.promptPlaceholder}
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm outline-none resize-y"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(loadingAction) || !prompt.trim()}
            onClick={() => void runCodeAction('generate')}
            className="compass-gradient-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium disabled:opacity-45 min-h-[40px]"
          >
            {loadingAction === 'generate' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Code2 className="w-4 h-4" />}
            <span>{t.code.generate}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(loadingAction) || !code.trim()}
            onClick={() => void runCodeAction('generate')}
            className="glass-surface inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium disabled:opacity-45 min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAction === 'generate' ? 'animate-spin' : ''}`} />
            <span>{t.code.regenerate}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(loadingAction) || !code.trim()}
            onClick={() => void runCodeAction('improve')}
            className="glass-surface inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium disabled:opacity-45 min-h-[40px]"
          >
            {loadingAction === 'improve' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
            <span>{t.code.improve}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(loadingAction) || !code.trim()}
            onClick={() => void runCodeAction('diagnose')}
            className="glass-surface inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium disabled:opacity-45 min-h-[40px]"
          >
            {loadingAction === 'diagnose' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bug className="w-3.5 h-3.5" />}
            <span>{t.code.diagnose}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(loadingAction) || !code.trim()}
            onClick={() => void runCodeAction('fix', 'Fix detected bugs and syntax/runtime issues.', issues.map((i) => i.message).join('; '))}
            className="glass-surface inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-[#075B9E] dark:text-[#50DDE0] disabled:opacity-45 min-h-[40px]"
          >
            {loadingAction === 'fix' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wrench className="w-3.5 h-3.5" />}
            <span>{t.code.fixErrors}</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Editor & Output */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="font-semibold text-base bg-transparent outline-none border-b border-transparent focus:border-[#168BCE] px-1 py-0.5 min-w-0 flex-1 sm:max-w-xs"
            />

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1 p-1 rounded-xl glass-surface">
                <button
                  type="button"
                  onClick={() => setViewMode('highlighted')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    viewMode === 'highlighted' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.code.editor}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('edit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    viewMode === 'edit' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Edit
                </button>
                {canPreviewInBrowser && (
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      viewMode === 'preview' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t.code.preview}</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={!code.trim()}
                onClick={() => void handleCopy()}
                className="glass-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium disabled:opacity-45"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : t.code.copy}</span>
              </button>

              <button
                type="button"
                disabled={!code.trim()}
                onClick={() => void handleDownload()}
                className="glass-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium disabled:opacity-45"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.code.download}</span>
              </button>
            </div>
          </div>

          {viewMode === 'preview' && canPreviewInBrowser ? (
            <PreviewSandbox
              files={previewFiles}
              projectType="tool"
              onFixWithAI={(runtimeErr) =>
                void runCodeAction('fix', 'Fix the runtime error detected in live preview.', runtimeErr)
              }
            />
          ) : viewMode === 'edit' ? (
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={`// Paste or write ${effectiveLang} code here...`}
              rows={18}
              spellCheck={false}
              className="w-full rounded-2xl p-4 bg-[#07192C] text-slate-100 font-mono text-xs leading-relaxed outline-none resize-y border border-sky-900/20"
            />
          ) : code.trim() ? (
            <CodeBlock
              code={code}
              language={effectiveLang.toLowerCase()}
              fileName={`${title}.${EXT_MAP[effectiveLang.toLowerCase()] || 'txt'}`}
              onDownload={() => void handleDownload()}
              maxHeightClass="max-h-[540px]"
            />
          ) : (
            <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
              <Code2 className="w-8 h-8 mx-auto text-[#168BCE]/60" />
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Describe what you want to build above or switch to Edit to paste existing code for inspection.
              </p>
            </div>
          )}

          {explanation && (
            <div className="glass-surface rounded-2xl p-4 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {explanation}
            </div>
          )}
        </div>

        {/* Diagnostics Sidebar */}
        <aside className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">{t.code.issuesTitle}</h2>
            <span className="text-xs text-slate-500 tabular-nums">{issues.length}</span>
          </div>

          {issues.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.code.noIssues}
            </p>
          ) : (
            <div className="space-y-3">
              {issues.map((issue, idx) => (
                <div key={idx} className="glass-surface rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{issue.severity}</span>
                    </span>
                    <span className="font-mono text-slate-500">{issue.lineHint}</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200">{issue.message}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{issue.fixSummary}</p>
                </div>
              ))}
              <button
                type="button"
                disabled={Boolean(loadingAction)}
                onClick={() =>
                  void runCodeAction('fix', 'Fix all diagnosed issues.', issues.map((i) => i.message).join('; '))
                }
                className="compass-gradient-btn w-full py-2.5 rounded-xl text-xs font-medium"
              >
                {t.code.fixErrors}
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

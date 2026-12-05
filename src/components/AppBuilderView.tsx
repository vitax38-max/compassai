import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Bot,
  Check,
  Code2,
  Download,
  Eye,
  FileCode,
  FolderTree,
  History,
  Layers,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { callAppBuilder } from '../services/geminiClient';
import { loadProjectDetails, saveFullProject } from '../services/firestoreStore';
import { CompassProject, ProjectFile, ProjectHistoryEntry, ProjectType, TEXT_MODELS } from '../types';
import { CodeBlock } from './CodeBlock';
import { PreviewSandbox } from './PreviewSandbox';

const PROJECT_TYPES: { id: ProjectType; label: string }[] = [
  { id: 'web-app', label: 'Web Application' },
  { id: 'website', label: 'Website / Landing' },
  { id: 'web-game', label: 'Web Game' },
  { id: 'android-compose', label: 'Android (Kotlin + Jetpack Compose)' },
  { id: 'tool', label: 'Utility / Tool' },
  { id: 'interactive-ui', label: 'Interactive Interface' },
];

export function AppBuilderView() {
  const {
    user,
    t,
    language,
    preferredModel,
    setPreferredModel,
    projects,
    setProjects,
    activeProjectId,
    setActiveProjectId,
    pendingPrompt,
    setPendingPrompt,
    activeSection,
    builderDraft,
    setBuilderDraft,
    logDownload,
  } = useWorkspace();

  const [prompt, setPrompt] = useState('');
  const [modifyPrompt, setModifyPrompt] = useState('');
  const [projectType, setProjectType] = useState<ProjectType>('web-app');
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [entryFile, setEntryFile] = useState('index.html');
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [history, setHistory] = useState<ProjectHistoryEntry[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
  const [editFileMode, setEditFileMode] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [lastUsedModel, setLastUsedModel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Load selected project from Firestore when activeProjectId changes
  useEffect(() => {
    if (!activeProjectId || !user) return;
    const meta = projects.find((p) => p.id === activeProjectId);
    if (!meta) return;

    setProjectName(meta.name);
    setProjectDesc(meta.description);
    setProjectType(meta.projectType);
    setEntryFile(meta.entryFile);
    setActiveTab(meta.projectType === 'android-compose' ? 'code' : 'preview');

    loadProjectDetails(user.uid, meta.id)
      .then((details) => {
        setFiles(details.files);
        setHistory(details.history);
        if (details.files.length > 0) {
          setSelectedFilePath(meta.entryFile || details.files[0].path);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load project files.'));
  }, [activeProjectId, user]);

  useEffect(() => {
    if (activeSection === 'builder' && pendingPrompt.trim()) {
      const p = pendingPrompt.trim();
      setPendingPrompt('');
      setPrompt(p);
      void handleBuild('create', p);
    }
  }, [activeSection, pendingPrompt]);

  useEffect(() => {
    if (activeSection === 'builder' && builderDraft && builderDraft.files.length > 0) {
      setProjectName(builderDraft.name);
      setProjectDesc(builderDraft.description);
      setProjectType(builderDraft.projectType);
      setFiles(builderDraft.files);
      const firstPath = builderDraft.files[0].path;
      setEntryFile(firstPath);
      setSelectedFilePath(firstPath);
      setActiveTab('preview');
      setLastUsedModel('Compass Chat → Builder');
      setHistory([]);
      setError(null);
      setRefreshNonce((n) => n + 1);
      setBuilderDraft(null);
    }
  }, [activeSection, builderDraft, setBuilderDraft]);

  const currentFile = useMemo(
    () => files.find((f) => f.path === selectedFilePath) || files[0] || null,
    [files, selectedFilePath]
  );

  const persistProject = async (
    data: { name: string; description: string; projectType: ProjectType; entryFile: string; files: ProjectFile[] },
    summary: string,
    instruction: string,
    existingId?: string
  ) => {
    if (!user) return;
    const saved: CompassProject = await saveFullProject(user.uid, {
      id: existingId,
      name: data.name,
      description: data.description,
      projectType: data.projectType,
      entryFile: data.entryFile,
      files: data.files,
      historySummary: summary,
      historyInstruction: instruction,
    });
    setActiveProjectId(saved.id);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
    const details = await loadProjectDetails(user.uid, saved.id);
    setHistory(details.history);
  };

  const handleBuild = async (
    action: 'create' | 'modify' | 'regenerate-file',
    overridePrompt?: string,
    targetPath?: string
  ) => {
    const instruction = (
      overridePrompt ?? (action === 'create' ? prompt : modifyPrompt)
    ).trim();
    if (!instruction || loadingAction) return;

    setError(null);
    setLoadingAction(action);

    try {
      const result = await callAppBuilder({
        action,
        prompt: instruction,
        projectType,
        existingFiles: action === 'create' ? undefined : files,
        targetFilePath: targetPath,
        model: preferredModel,
        outputLanguage: language,
      });

      setProjectName(result.name);
      setProjectDesc(result.description);
      setEntryFile(result.entryFile);
      setFiles(result.files);
      if (result.model) setLastUsedModel(result.model);
      if (result.files.length > 0) {
        setSelectedFilePath(targetPath || result.entryFile || result.files[0].path);
      }
      setActiveTab(result.projectType === 'android-compose' ? 'code' : 'preview');
      setRefreshNonce((n) => n + 1);

      if (action === 'modify') setModifyPrompt('');

      if (user) {
        await persistProject(
          {
            name: result.name,
            description: result.description,
            projectType: result.projectType,
            entryFile: result.entryFile,
            files: result.files,
          },
          result.summary,
          instruction,
          action === 'create' ? undefined : activeProjectId || undefined
        );
      } else {
        setHistory((prev) => [
          {
            id: `hist_${Date.now()}`,
            ownerId: 'guest',
            projectId: 'local',
            summary: result.summary,
            instruction,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'App Builder failed to generate project.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleFileContentEdit = (nextContent: string) => {
    if (!currentFile) return;
    setFiles((prev) =>
      prev.map((f) => (f.path === currentFile.path ? { ...f, content: nextContent } : f))
    );
    setRefreshNonce((n) => n + 1);
  };

  const handleManualSave = async () => {
    if (!user || files.length === 0) return;
    setLoadingAction('save');
    try {
      await persistProject(
        {
          name: projectName || 'Compass Project',
          description: projectDesc || 'Edited in App Builder',
          projectType,
          entryFile,
          files,
        },
        'Manual file edits saved',
        'Manual editor update',
        activeProjectId || undefined
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDownloadZip = async () => {
    if (files.length === 0) return;
    const zip = new JSZip();
    for (const f of files) {
      zip.file(f.path, f.content);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const safeName = (projectName || 'compass-project').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const fileName = `${safeName}.zip`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    await logDownload(projectName || safeName, fileName, 'project', activeProjectId || 'local');
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.builder.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t.builder.subtitle}</p>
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
          {files.length > 0 && user && (
            <button
              type="button"
              disabled={Boolean(loadingAction)}
              onClick={() => void handleManualSave()}
              className="glass-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium"
            >
              {savedNotice ? <Check className="w-4 h-4 text-emerald-500" /> : <Save className="w-4 h-4" />}
              <span>{savedNotice ? 'Saved' : t.builder.saveProject}</span>
            </button>
          )}
          {files.length > 0 && (
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              className="compass-gradient-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium"
            >
              <Download className="w-4 h-4" />
              <span>{t.builder.downloadZip}</span>
            </button>
          )}
        </div>
      </div>

      {/* Creation Prompt Form */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">{t.builder.projectType}</label>
            <select
              value={projectType}
              onChange={(e) => setProjectType(e.target.value as ProjectType)}
              className="w-full glass-input rounded-xl px-3 py-2.5 text-xs outline-none"
            >
              {PROJECT_TYPES.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Application Blueprint</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleBuild('create');
                  }
                }}
                placeholder={t.builder.promptPlaceholder}
                className="flex-1 glass-input rounded-xl px-4 py-2.5 text-sm outline-none"
              />
              <button
                type="button"
                disabled={Boolean(loadingAction) || !prompt.trim()}
                onClick={() => void handleBuild('create')}
                className="compass-gradient-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium disabled:opacity-45 whitespace-nowrap shrink-0 min-h-[44px]"
              >
                {loadingAction === 'create' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                <span>{t.builder.build}</span>
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Workspace Area */}
      {files.length > 0 && (
        <div className="space-y-4">
          {/* Iterative Modification Bar */}
          <div className="glass-surface rounded-2xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#168BCE] dark:text-[#50DDE0] hidden sm:block ml-1 shrink-0" />
            <input
              type="text"
              value={modifyPrompt}
              onChange={(e) => setModifyPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleBuild('modify');
                }
              }}
              placeholder={t.builder.modifyPlaceholder}
              className="flex-1 bg-transparent px-2 py-1.5 text-sm outline-none"
            />
            <button
              type="button"
              disabled={Boolean(loadingAction) || !modifyPrompt.trim()}
              onClick={() => void handleBuild('modify')}
              className="compass-gradient-btn px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              {loadingAction === 'modify' ? 'Updating...' : t.builder.applyChanges}
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[260px_1fr] gap-4">
            {/* File Tree & History */}
            <aside className="glass-panel rounded-3xl p-4 space-y-5 h-fit">
              <div className="space-y-1">
                <h2 className="font-semibold text-sm truncate">{projectName}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{projectDesc}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <FolderTree className="w-3.5 h-3.5" />
                  <span>{t.builder.filesLabel} ({files.length})</span>
                </div>
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {files.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => {
                        setSelectedFilePath(f.path);
                        setActiveTab('code');
                      }}
                      className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-mono text-left transition-colors ${
                        currentFile?.path === f.path
                          ? 'bg-[#168BCE]/15 text-[#075B9E] dark:text-[#50DDE0] font-medium'
                          : 'hover:bg-white/60 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{f.path}</span>
                    </button>
                  ))}
                </div>
              </div>

              {history.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/40 dark:border-white/10">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <History className="w-3.5 h-3.5" />
                    <span>{t.builder.historyLabel}</span>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {history.map((h) => (
                      <div key={h.id} className="text-xs space-y-0.5 glass-surface rounded-xl p-2.5">
                        <p className="font-medium text-slate-700 dark:text-slate-200">{h.summary}</p>
                        <p className="text-[11px] text-slate-500 truncate">{h.instruction}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>

            {/* Code & Preview Viewport */}
            <div className="glass-panel rounded-3xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 rounded-xl glass-surface">
                  <button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      activeTab === 'preview' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t.builder.previewTab}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('code')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      activeTab === 'code' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{t.builder.codeTab}</span>
                  </button>
                </div>

                {activeTab === 'code' && currentFile && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditFileMode((v) => !v)}
                      className="glass-surface px-3 py-1.5 rounded-xl text-xs font-medium"
                    >
                      {editFileMode ? 'View Highlighted' : 'Edit File'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(loadingAction)}
                      onClick={() =>
                        void handleBuild(
                          'regenerate-file',
                          `Regenerate and improve ${currentFile.path} cleanly.`,
                          currentFile.path
                        )
                      }
                      className="glass-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingAction === 'regenerate-file' ? 'animate-spin' : ''}`} />
                      <span>{t.builder.regenerateFile}</span>
                    </button>
                  </div>
                )}
              </div>

              {activeTab === 'preview' ? (
                <PreviewSandbox
                  files={files}
                  projectType={projectType}
                  refreshNonce={refreshNonce}
                  onFixWithAI={(runtimeErr) =>
                    void handleBuild('modify', `Fix this runtime error in the app: ${runtimeErr}`)
                  }
                />
              ) : currentFile ? (
                editFileMode ? (
                  <textarea
                    value={currentFile.content}
                    onChange={(e) => handleFileContentEdit(e.target.value)}
                    rows={20}
                    spellCheck={false}
                    className="w-full rounded-2xl p-4 bg-[#07192C] text-slate-100 font-mono text-xs leading-relaxed outline-none resize-y"
                  />
                ) : (
                  <CodeBlock
                    code={currentFile.content}
                    language={currentFile.language}
                    fileName={currentFile.path}
                    maxHeightClass="max-h-[560px]"
                  />
                )
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

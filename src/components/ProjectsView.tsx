import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderKanban,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { loadProjectDetails } from '../services/firestoreStore';
import { CompassProject, ProjectType } from '../types';

export function ProjectsView() {
  const {
    user,
    t,
    projects,
    setActiveProjectId,
    navigateTo,
    renameProject,
    duplicateProject,
    removeProject,
    logDownload,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ProjectType>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesType = typeFilter === 'all' || p.projectType === typeFilter;
      const matchesText =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return matchesType && matchesText;
    });
  }, [projects, search, typeFilter]);

  const startRename = (project: CompassProject) => {
    setEditingId(project.id);
    setEditName(project.name);
    setEditDesc(project.description);
  };

  const submitRename = async (id: string) => {
    if (!editName.trim()) return;
    setBusyId(id);
    try {
      await renameProject(id, editName.trim(), editDesc.trim());
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (project: CompassProject) => {
    setBusyId(project.id);
    try {
      await duplicateProject(project);
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (project: CompassProject) => {
    if (!user) return;
    setBusyId(project.id);
    try {
      const details = await loadProjectDetails(user.uid, project.id);
      const zip = new JSZip();
      for (const f of details.files) {
        zip.file(f.path, f.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const fileName = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      await logDownload(project.name, fileName, 'project', project.id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.projects.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t.projects.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveProjectId(null);
            navigateTo('builder');
          }}
          className="compass-gradient-btn px-4 py-2.5 rounded-xl text-xs font-medium"
        >
          {t.home.createFirst}
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-panel rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 glass-input rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.projects.searchPlaceholder}
            className="flex-1 bg-transparent text-sm outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | ProjectType)}
          className="glass-input rounded-xl px-3 py-2 text-xs outline-none"
        >
          <option value="all">All types</option>
          <option value="web-app">Web App</option>
          <option value="website">Website</option>
          <option value="web-game">Web Game</option>
          <option value="android-compose">Android Compose</option>
          <option value="tool">Tool</option>
          <option value="interactive-ui">Interactive UI</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-surface rounded-3xl p-10 text-center space-y-3">
          <FolderKanban className="w-9 h-9 mx-auto text-[#168BCE]/60" />
          <p className="text-sm text-slate-600 dark:text-slate-300">{t.projects.empty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((project) => (
            <div key={project.id} className="glass-panel rounded-3xl p-5 space-y-4">
              {editingId === project.id ? (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full glass-input rounded-xl px-3 py-2 text-sm font-medium outline-none"
                  />
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs outline-none resize-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => void submitRename(project.id)}
                      className="compass-gradient-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="glass-surface inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <h3 className="font-semibold text-base truncate">{project.name}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{project.projectType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{project.fileCount} {t.projects.filesCount}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(project.createdAtMs).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {project.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProjectId(project.id);
                        navigateTo('builder');
                      }}
                      className="compass-gradient-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t.projects.open}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startRename(project)}
                      className="glass-surface inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t.projects.rename}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => void handleDuplicate(project)}
                      className="glass-surface inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t.projects.duplicate}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => void handleDownload(project)}
                      className="glass-surface inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.projects.download}</span>
                    </button>

                    {confirmDeleteId === project.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void removeProject(project.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-3 py-2 rounded-xl text-xs font-medium bg-red-600 text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="glass-surface px-2.5 py-2 rounded-xl text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(project.id)}
                        className="glass-surface inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.projects.delete}</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

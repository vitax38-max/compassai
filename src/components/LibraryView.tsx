import { useMemo, useState } from 'react';
import {
  Code2,
  Download,
  ExternalLink,
  FolderKanban,
  Image as ImageIcon,
  MessageSquare,
  Search,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

type LibraryFilter = 'all' | 'images' | 'code' | 'projects' | 'chats' | 'downloads';

export function LibraryView() {
  const {
    t,
    images,
    snippets,
    projects,
    chats,
    downloads,
    navigateTo,
    setActiveChatId,
    setActiveSnippetId,
    setActiveProjectId,
    removeImage,
    removeSnippet,
    removeChat,
    removeProject,
  } = useWorkspace();

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();

  const filteredImages = useMemo(
    () =>
      filter === 'all' || filter === 'images'
        ? images.filter((i) => !q || i.prompt.toLowerCase().includes(q) || i.style.toLowerCase().includes(q))
        : [],
    [filter, images, q]
  );

  const filteredSnippets = useMemo(
    () =>
      filter === 'all' || filter === 'code'
        ? snippets.filter(
            (s) =>
              !q ||
              s.title.toLowerCase().includes(q) ||
              s.language.toLowerCase().includes(q) ||
              s.prompt.toLowerCase().includes(q)
          )
        : [],
    [filter, snippets, q]
  );

  const filteredProjects = useMemo(
    () =>
      filter === 'all' || filter === 'projects'
        ? projects.filter(
            (p) => !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
          )
        : [],
    [filter, projects, q]
  );

  const filteredChats = useMemo(
    () =>
      filter === 'all' || filter === 'chats'
        ? chats.filter(
            (c) =>
              !q || c.title.toLowerCase().includes(q) || c.lastMessagePreview.toLowerCase().includes(q)
          )
        : [],
    [filter, chats, q]
  );

  const filteredDownloads = useMemo(
    () =>
      filter === 'all' || filter === 'downloads'
        ? downloads.filter(
            (d) => !q || d.title.toLowerCase().includes(q) || d.fileName.toLowerCase().includes(q)
          )
        : [],
    [filter, downloads, q]
  );

  const totalMatches =
    filteredImages.length +
    filteredSnippets.length +
    filteredProjects.length +
    filteredChats.length +
    filteredDownloads.length;

  const tabs: { id: LibraryFilter; label: string; count: number }[] = [
    { id: 'all', label: t.library.all, count: images.length + snippets.length + projects.length + chats.length + downloads.length },
    { id: 'images', label: t.library.images, count: images.length },
    { id: 'code', label: t.library.code, count: snippets.length },
    { id: 'projects', label: t.library.projects, count: projects.length },
    { id: 'chats', label: t.library.chats, count: chats.length },
    { id: 'downloads', label: t.library.downloads, count: downloads.length },
  ];

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.library.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t.library.subtitle}</p>
      </div>

      {/* Search & Segmented Filter */}
      <div className="glass-panel rounded-2xl p-3 space-y-3">
        <div className="flex items-center gap-2 glass-input rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.library.searchPlaceholder}
            className="flex-1 bg-transparent text-sm outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                filter === tab.id
                  ? 'bg-[#168BCE] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/50'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </div>

      {totalMatches === 0 ? (
        <div className="glass-surface rounded-3xl p-10 text-center text-sm text-slate-600 dark:text-slate-300">
          {t.library.empty}
        </div>
      ) : (
        <div className="space-y-6">
          {filteredImages.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">{t.library.images}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredImages.map((img) => (
                  <div key={img.id} className="glass-panel rounded-2xl p-2 space-y-2 group relative">
                    <img
                      src={img.thumbnailDataUrl}
                      alt={img.prompt}
                      referrerPolicy="no-referrer"
                      onClick={() => navigateTo('image')}
                      className="w-full aspect-square object-cover rounded-xl cursor-pointer"
                    />
                    <div className="px-1 flex items-center justify-between gap-2">
                      <p className="text-xs truncate">{img.prompt}</p>
                      <button
                        type="button"
                        onClick={() => void removeImage(img.id)}
                        className="p-1 text-slate-400 hover:text-red-500 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredSnippets.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">{t.library.code}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredSnippets.map((snip) => (
                  <div key={snip.id} className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-[#168BCE] shrink-0" />
                        <h3 className="font-medium text-sm truncate">{snip.title}</h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {snip.language} · {new Date(snip.updatedAtMs).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSnippetId(snip.id);
                          navigateTo('code');
                        }}
                        className="glass-surface p-2 rounded-xl hover:text-[#168BCE]"
                        title="Open in Code Studio"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeSnippet(snip.id)}
                        className="glass-surface p-2 rounded-xl hover:text-red-500"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredProjects.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">{t.library.projects}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredProjects.map((proj) => (
                  <div key={proj.id} className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <FolderKanban className="w-4 h-4 text-[#168BCE] shrink-0" />
                        <h3 className="font-medium text-sm truncate">{proj.name}</h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {proj.projectType} · {proj.fileCount} {t.projects.filesCount}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProjectId(proj.id);
                          navigateTo('builder');
                        }}
                        className="glass-surface p-2 rounded-xl hover:text-[#168BCE]"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeProject(proj.id)}
                        className="glass-surface p-2 rounded-xl hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredChats.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">{t.library.chats}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredChats.map((chat) => (
                  <div key={chat.id} className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-[#168BCE] shrink-0" />
                        <h3 className="font-medium text-sm truncate">{chat.title}</h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {chat.lastMessagePreview || `${chat.messageCount} messages`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveChatId(chat.id);
                          navigateTo('chat');
                        }}
                        className="glass-surface p-2 rounded-xl hover:text-[#168BCE]"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeChat(chat.id)}
                        className="glass-surface p-2 rounded-xl hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredDownloads.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">{t.library.downloads}</h2>
              <div className="glass-panel rounded-2xl divide-y divide-slate-200/50 dark:divide-slate-700/40">
                {filteredDownloads.map((dl) => (
                  <div key={dl.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {dl.category === 'image' ? (
                        <ImageIcon className="w-4 h-4 text-[#168BCE] shrink-0" />
                      ) : dl.category === 'project' ? (
                        <FolderKanban className="w-4 h-4 text-[#168BCE] shrink-0" />
                      ) : (
                        <Download className="w-4 h-4 text-[#168BCE] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium truncate">{dl.fileName}</p>
                        <p className="text-slate-500 dark:text-slate-400 truncate">{dl.title}</p>
                      </div>
                    </div>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {new Date(dl.createdAtMs).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

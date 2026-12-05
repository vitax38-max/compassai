import { useState } from 'react';
import { Code2, Download, Eye, Maximize2, Minimize2, RefreshCw, X } from 'lucide-react';
import { InteractiveWindowArtifact } from '../types';

interface InteractiveWindowModalProps {
  windowData: InteractiveWindowArtifact;
  onClose: () => void;
  onDownload: (windowData: InteractiveWindowArtifact) => void;
}

export function InteractiveWindowModal({ windowData, onClose, onDownload }: InteractiveWindowModalProps) {
  const [maximized, setMaximized] = useState(false);
  const [viewTab, setViewTab] = useState<'preview' | 'code'>('preview');
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-3 md:p-6">
      <div
        className={`glass-panel rounded-3xl flex flex-col overflow-hidden shadow-2xl transition-all ${
          maximized ? 'w-full h-full' : 'w-full max-w-5xl h-[84vh]'
        }`}
      >
        {/* Window Title Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/40 dark:border-white/10">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm truncate">{windowData.title}</h3>
            {windowData.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{windowData.description}</p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-xl glass-surface">
              <button
                type="button"
                onClick={() => setViewTab('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${
                  viewTab === 'preview' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setViewTab('code')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${
                  viewTab === 'code' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Code</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Reload"
              className="p-2 rounded-xl glass-surface hover:bg-white/80 dark:hover:bg-slate-800/80"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onDownload(windowData)}
              title="Download HTML"
              className="p-2 rounded-xl glass-surface hover:bg-white/80 dark:hover:bg-slate-800/80"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMaximized((m) => !m)}
              title={maximized ? 'Restore' : 'Maximize'}
              className="p-2 rounded-xl glass-surface hover:bg-white/80 dark:hover:bg-slate-800/80 hidden sm:inline-flex"
            >
              {maximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Close Window"
              className="p-2 rounded-xl bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 bg-white dark:bg-[#07192C]">
          {viewTab === 'preview' ? (
            <iframe
              key={reloadKey}
              title={windowData.title}
              srcDoc={windowData.html}
              sandbox="allow-scripts allow-forms"
              className="w-full h-full border-0 bg-white"
            />
          ) : (
            <pre className="w-full h-full overflow-auto p-5 text-xs font-mono text-slate-100 bg-[#07192C] leading-relaxed">
              <code>{windowData.html}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

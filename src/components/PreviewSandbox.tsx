import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, Smartphone, Wrench } from 'lucide-react';
import { ProjectFile, ProjectType } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';

interface PreviewSandboxProps {
  files: ProjectFile[];
  projectType: ProjectType;
  refreshNonce?: number;
  onFixWithAI?: (runtimeError: string) => void;
}

function buildBundledHtml(files: ProjectFile[]): { html: string; runnable: boolean; reason?: string } {
  const htmlFile =
    files.find((f) => f.path.toLowerCase() === 'index.html') ||
    files.find((f) => f.path.toLowerCase().endsWith('.html'));

  if (!htmlFile) {
    return {
      runnable: false,
      html: '',
      reason: 'No index.html entry file was found in this project.',
    };
  }

  let html = htmlFile.content;

  // Inject runtime error bridge before </head> or at top
  const errorBridge = `
<script>
window.addEventListener('error', function(e) {
  window.parent.postMessage({ type: 'compass-preview-error', message: (e.message || 'Runtime error') + (e.lineno ? ' (line ' + e.lineno + ')' : '') }, '*');
});
window.addEventListener('unhandledrejection', function(e) {
  window.parent.postMessage({ type: 'compass-preview-error', message: 'Unhandled Promise: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)) }, '*');
});
</script>`;

  if (html.includes('</head>')) {
    html = html.replace('</head>', `${errorBridge}\n</head>`);
  } else {
    html = `${errorBridge}\n${html}`;
  }

  // Inline local CSS <link rel="stylesheet" href="...">
  for (const file of files) {
    if (file.path.toLowerCase().endsWith('.css')) {
      const base = file.path.split('/').pop() || file.path;
      const linkRegex = new RegExp(
        `<link[^>]+href=["'](?:\\.\\/)?(?:${file.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})["'][^>]*>`,
        'gi'
      );
      if (linkRegex.test(html)) {
        html = html.replace(linkRegex, `<style>\n${file.content}\n</style>`);
      } else if (!html.includes(file.content)) {
        html = html.replace('</head>', `<style>\n${file.content}\n</style>\n</head>`);
      }
    }
  }

  // Inline local JS <script src="..."></script>
  for (const file of files) {
    if (file.path.toLowerCase().endsWith('.js')) {
      const base = file.path.split('/').pop() || file.path;
      const scriptRegex = new RegExp(
        `<script[^>]+src=["'](?:\\.\\/)?(?:${file.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})["'][^>]*><\\/script>`,
        'gi'
      );
      if (scriptRegex.test(html)) {
        html = html.replace(scriptRegex, `<script>\n${file.content}\n</script>`);
      } else if (!html.includes(file.content)) {
        html = html.replace('</body>', `<script>\n${file.content}\n</script>\n</body>`);
      }
    }
  }

  return { html, runnable: true };
}

export function PreviewSandbox({ files, projectType, refreshNonce = 0, onFixWithAI }: PreviewSandboxProps) {
  const { t } = useWorkspace();
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [localReload, setLocalReload] = useState(0);

  useEffect(() => {
    setRuntimeError(null);
  }, [files, refreshNonce, localReload]);

  useEffect(() => {
    const onMsg = (event: MessageEvent) => {
      if (event.data && event.data.type === 'compass-preview-error' && typeof event.data.message === 'string') {
        setRuntimeError(event.data.message);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const bundle = useMemo(() => {
    if (projectType === 'android-compose') {
      return {
        runnable: false,
        html: '',
        reason: t.builder.androidNotice,
      };
    }
    return buildBundledHtml(files);
  }, [files, projectType, t.builder.androidNotice]);

  if (!bundle.runnable) {
    return (
      <div className="glass-surface rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[360px] space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-sky-500/15 text-[#075B9E] dark:text-[#50DDE0] flex items-center justify-center">
          <Smartphone className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-semibold">
          {projectType === 'android-compose' ? 'Native Android (Kotlin + Jetpack Compose)' : 'Browser Preview Unavailable'}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg leading-relaxed">
          {bundle.reason}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Isolated browser sandbox
        </span>
        <button
          type="button"
          onClick={() => setLocalReload((n) => n + 1)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium glass-surface hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reload Preview</span>
        </button>
      </div>

      {runtimeError && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-mono break-all">{runtimeError}</span>
          </div>
          {onFixWithAI && (
            <button
              type="button"
              onClick={() => onFixWithAI(runtimeError)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 transition-colors shrink-0"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>{t.code.fixErrors}</span>
            </button>
          )}
        </div>
      )}

      <div className="rounded-2xl overflow-hidden border border-sky-900/15 dark:border-cyan-200/15 bg-white shadow-sm">
        <iframe
          key={`${refreshNonce}-${localReload}`}
          title="Compass AI Live Preview"
          srcDoc={bundle.html}
          sandbox="allow-scripts allow-forms"
          className="w-full h-[520px] bg-white border-0"
        />
      </div>
    </div>
  );
}

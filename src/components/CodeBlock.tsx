import { useMemo, useState } from 'react';
import hljs from 'highlight.js';
import { AppWindow, Check, Copy, Download, Eye, EyeOff } from 'lucide-react';
import { InteractiveWindowArtifact } from '../types';

interface CodeBlockProps {
  code: string;
  language?: string;
  fileName?: string;
  onDownload?: () => void;
  onOpenWindow?: (win: InteractiveWindowArtifact) => void;
  maxHeightClass?: string;
  allowPreview?: boolean;
}

function buildInlinePreviewDoc(code: string, lang: string): string {
  const lower = lang.toLowerCase();
  const trimmed = code.trim();
  if (trimmed.toLowerCase().startsWith('<!doctype') || /<html[\s>]/i.test(trimmed)) {
    return code;
  }
  if (lower === 'html' || lower === 'htm' || /<[a-z][\s\S]*>/i.test(trimmed)) {
    if (lower === 'svg' || trimmed.startsWith('<svg')) {
      return `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f7fcff;">${code}</body></html>`;
    }
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui,-apple-system,sans-serif;margin:0;padding:16px;}</style></head><body>${code}</body></html>`;
  }
  if (lower === 'css') {
    return `<!doctype html><html><head><style>${code}</style></head><body style="font-family:system-ui,sans-serif;padding:24px"><div class="card container"><h2>CSS Live Preview</h2><p>Styled element preview.</p><button class="btn">Button</button></div></body></html>`;
  }
  return `<!doctype html><html><head><style>body{font-family:system-ui,sans-serif;padding:20px;color:#0f172a;margin:0}pre{background:#f1f5f9;padding:12px;border-radius:10px;overflow:auto}</style></head><body><div id="app"></div><pre id="out"></pre><script>const out=document.getElementById('out');const orig=console.log;console.log=(...a)=>{orig(...a);out.textContent+=a.map(v=>typeof v==='object'?JSON.stringify(v,null,2):String(v)).join(' ')+'\\n';};try{${code}}catch(e){out.textContent+='Error: '+e.message;}</script></body></html>`;
}

export function CodeBlock({
  code,
  language = 'typescript',
  fileName,
  onDownload,
  onOpenWindow,
  maxHeightClass = 'max-h-[480px]',
  allowPreview = true,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const isPreviewable = useMemo(() => {
    if (!allowPreview) return false;
    const l = language.toLowerCase();
    return (
      ['html', 'htm', 'svg', 'css', 'javascript', 'js'].includes(l) ||
      code.trim().toLowerCase().startsWith('<!doctype') ||
      code.includes('<html')
    );
  }, [allowPreview, language, code]);

  const previewHtml = useMemo(
    () => (isPreviewable ? buildInlinePreviewDoc(code, language) : ''),
    [isPreviewable, code, language]
  );

  const highlightedHtml = useMemo(() => {
    const normalized = language.toLowerCase();
    try {
      if (normalized && hljs.getLanguage(normalized)) {
        return hljs.highlight(code, { language: normalized }).value;
      }
      return hljs.highlightAuto(code).value;
    } catch {
      return code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
  }, [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="rounded-2xl overflow-hidden border border-sky-900/15 dark:border-cyan-200/15 bg-[#07192C] text-slate-100 shadow-sm my-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-[#0A223B]/90">
        <div className="flex items-center gap-2 text-xs text-cyan-200/80 font-mono truncate min-w-0">
          <span className="truncate">{fileName || language || 'code'}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {isPreviewable && (
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors whitespace-nowrap ${
                showPreview ? 'bg-[#168BCE] text-white' : 'text-cyan-200 hover:bg-white/10'
              }`}
            >
              {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>Preview</span>
            </button>
          )}
          {isPreviewable && onOpenWindow && (
            <button
              type="button"
              onClick={() =>
                onOpenWindow({
                  id: `win_${Date.now()}`,
                  title: fileName || `${language.toUpperCase()} Interactive Window`,
                  description: 'Live interactive preview generated in Chat AI',
                  html: previewHtml,
                })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <AppWindow className="w-3.5 h-3.5" />
              <span>Window</span>
            </button>
          )}
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-cyan-300" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {showPreview ? (
        <div className="bg-white">
          <iframe
            title={fileName || 'Code Preview'}
            srcDoc={previewHtml}
            sandbox="allow-scripts allow-forms"
            className="w-full h-[360px] border-0 bg-white"
          />
        </div>
      ) : (
        <pre className={`p-4 overflow-auto text-xs leading-relaxed font-mono ${maxHeightClass}`}>
          <code
            className="hljs"
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        </pre>
      )}
    </div>
  );
}

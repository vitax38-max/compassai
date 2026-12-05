import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Loader2,
  PenTool,
  RefreshCw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  callFreeVectorSvg,
  callImageStudio,
  ImageGenerationError,
  searchGoogleImagesApi,
} from '../services/geminiClient';
import { saveGeneratedImage } from '../services/firestoreStore';
import { GeneratedImageItem, GoogleImageResult, GroundingSource, IMAGE_MODELS } from '../types';

const STYLES = [
  'Minimalist Glass',
  'Architectural 3D',
  'Editorial Photography',
  'Isometric Technical',
  'Watercolor & Ink',
  'Vector Flat',
  'Product Studio',
  'None',
];

const ASPECT_RATIOS = ['1:1', '4:3', '16:9', '3:4', '9:16'];

export function ImageStudioView() {
  const {
    user,
    t,
    language,
    images,
    setImages,
    removeImage,
    pendingPrompt,
    setPendingPrompt,
    activeSection,
    logDownload,
  } = useWorkspace();

  const [studioMode, setStudioMode] = useState<'ai-image' | 'vector-svg' | 'web-photos'>('ai-image');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Minimalist Glass');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [imageModel, setImageModel] = useState<string>('auto-image');
  const [selectedImage, setSelectedImage] = useState<GeneratedImageItem | null>(null);
  const [webPhotos, setWebPhotos] = useState<GoogleImageResult[]>([]);
  const [webSources, setWebSources] = useState<GroundingSource[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; showFreeAlternatives?: boolean } | null>(null);

  useEffect(() => {
    if (!selectedImage && images.length > 0) {
      setSelectedImage(images[0]);
    }
  }, [images, selectedImage]);

  useEffect(() => {
    if (activeSection === 'image' && pendingPrompt.trim()) {
      const p = pendingPrompt.trim();
      setPendingPrompt('');
      setPrompt(p);
      void handleGenerate(p);
    }
  }, [activeSection, pendingPrompt]);

  const handleGenerate = async (
    overridePrompt?: string,
    referenceItem?: GeneratedImageItem,
    forcedMode?: 'ai-image' | 'vector-svg' | 'web-photos'
  ) => {
    const activePrompt = (overridePrompt ?? prompt).trim();
    const mode = forcedMode ?? studioMode;
    if (!activePrompt || isGenerating) return;
    if (forcedMode) setStudioMode(forcedMode);

    setError(null);
    setNotice(null);
    setIsGenerating(true);

    try {
      if (mode === 'web-photos') {
        const res = await searchGoogleImagesApi(activePrompt);
        setWebPhotos(res.images || []);
        setWebSources(res.sources || []);
        if (!res.images || res.images.length === 0) {
          setError({
            message:
              language === 'es'
                ? 'No se encontraron fotos directas para esa búsqueda; usa el enlace a Google Imágenes.'
                : 'No direct photos matched that query; open the Google Images link to browse.',
          });
        }
        return;
      }

      let result: { imageDataUrl: string; model: string; aspectRatio: string; notice?: string };
      if (mode === 'vector-svg') {
        result = await callFreeVectorSvg({
          prompt: activePrompt,
          style,
          aspectRatio,
        });
      } else {
        let refBase64: string | undefined;
        let refMime: string | undefined;
        if (referenceItem) {
          const src = referenceItem.fullDataUrl || referenceItem.thumbnailDataUrl;
          const match = /^data:([^;]+);base64,(.+)$/.exec(src);
          if (match) {
            refMime = match[1];
            refBase64 = match[2];
          }
        }

        result = await callImageStudio({
          prompt: activePrompt,
          style,
          aspectRatio,
          model: imageModel,
          referenceImageBase64: refBase64,
          referenceImageMimeType: refMime,
        });
      }

      if (result.notice) {
        setNotice(result.notice);
      }

      let savedItem: GeneratedImageItem;
      if (user) {
        savedItem = await saveGeneratedImage(user.uid, {
          prompt: activePrompt,
          style,
          aspectRatio: result.aspectRatio,
          model: result.model,
          fullDataUrl: result.imageDataUrl,
        });
      } else {
        savedItem = {
          id: `img_${Date.now()}`,
          ownerId: 'guest',
          prompt: activePrompt,
          style,
          aspectRatio: result.aspectRatio,
          model: result.model,
          thumbnailDataUrl: result.imageDataUrl,
          fullDataUrl: result.imageDataUrl,
          createdAtMs: Date.now(),
        };
      }

      setImages((prev) => [savedItem, ...prev]);
      setSelectedImage(savedItem);
    } catch (err) {
      if (err instanceof ImageGenerationError) {
        setError({ message: err.message, showFreeAlternatives: true });
      } else {
        setError({ message: err instanceof Error ? err.message : 'Image generation failed.' });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (item: GeneratedImageItem) => {
    const url = item.fullDataUrl || item.thumbnailDataUrl;
    const isSvg = url.startsWith('data:image/svg+xml');
    const fileName = `compass-image-${item.id}.${isSvg ? 'svg' : 'png'}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    await logDownload(item.prompt.slice(0, 60), fileName, 'image', item.id);
  };

  const handleDownloadWebPhoto = async (photo: GoogleImageResult) => {
    try {
      const res = await fetch(photo.proxyUrl);
      const blob = await res.blob();
      const mime = blob.type.toLowerCase();
      const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
      const fileName = `${photo.sourceTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'web-photo'}.${ext}`;
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(objectUrl);
      await logDownload(photo.sourceTitle, fileName, 'image', `web_${Date.now()}`);
    } catch {
      const a = document.createElement('a');
      a.href = photo.proxyUrl;
      a.download = 'compass-photo.jpg';
      a.click();
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.image.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t.image.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5">
        {/* Controls */}
        <div className="glass-panel rounded-3xl p-5 space-y-4 h-fit">
          {/* Studio Mode Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl glass-surface">
            <button
              type="button"
              onClick={() => {
                setStudioMode('ai-image');
                setError(null);
              }}
              className={`px-2 py-2 rounded-xl text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors ${
                studioMode === 'ai-image' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">AI Image</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioMode('vector-svg');
                setError(null);
              }}
              className={`px-2 py-2 rounded-xl text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors ${
                studioMode === 'vector-svg' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{language === 'es' ? 'SVG Gratis' : 'Free SVG'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioMode('web-photos');
                setError(null);
              }}
              className={`px-2 py-2 rounded-xl text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors ${
                studioMode === 'web-photos' ? 'bg-[#168BCE] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{language === 'es' ? 'Fotos Web' : 'Web Photos'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Prompt</label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t.image.promptPlaceholder}
              className="w-full glass-input rounded-2xl px-4 py-3 text-sm outline-none resize-y"
            />
          </div>

          {studioMode !== 'web-photos' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">{t.image.style}</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full glass-input rounded-xl px-3 py-2.5 text-xs outline-none"
                >
                  {STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">{t.image.aspectRatio}</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="w-full glass-input rounded-xl px-3 py-2.5 text-xs outline-none"
                >
                  {ASPECT_RATIOS.map((ar) => (
                    <option key={ar} value={ar}>
                      {ar}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {studioMode === 'ai-image' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Image Model</label>
              <select
                value={imageModel}
                onChange={(e) => setImageModel(e.target.value)}
                className="w-full glass-input rounded-xl px-3 py-2.5 text-xs outline-none"
              >
                {IMAGE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} · {m.tier}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={isGenerating || !prompt.trim()}
              onClick={() => void handleGenerate()}
              className="compass-gradient-btn flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-medium disabled:opacity-45 min-h-[44px]"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {studioMode === 'web-photos'
                  ? language === 'es'
                    ? 'Buscar fotos gratis'
                    : 'Search Free Photos'
                  : studioMode === 'vector-svg'
                    ? language === 'es'
                      ? 'Crear SVG gratis'
                      : 'Generate Free SVG'
                    : t.image.generate}
              </span>
            </button>

            {studioMode === 'ai-image' && selectedImage && (
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerate(prompt.trim() || selectedImage.prompt, selectedImage)}
                className="glass-surface inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium min-h-[44px]"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{t.image.variation}</span>
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {studioMode === 'vector-svg'
              ? language === 'es'
                ? 'Diseña ilustraciones vectoriales SVG descargables 100% gratis con Compass Vector.'
                : 'Designs 100% free downloadable SVG vector artwork with Compass Vector.'
              : studioMode === 'web-photos'
                ? language === 'es'
                  ? 'Busca fotografías reales gratuitas de la web y Google Imágenes.'
                  : 'Searches real free photographs from the web and Google Images.'
                : language === 'es'
                  ? '100% gratis sin API key: usa Compass Vision Studio y cambia a Compass Vector SVG si está en pausa.'
                  : '100% free without an API key: uses Compass Vision Studio and falls back to Compass Vector SVG if cooling down.'}
          </p>

          {notice && (
            <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-[#075B9E] dark:text-[#B7F3F5]">
              {notice}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2.5 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-start gap-2 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error.message}</span>
              </div>
              {error.showFreeAlternatives && (
                <div className="space-y-2 pl-6">
                  <p className="text-amber-700/90 dark:text-amber-300/90">
                    {language === 'es'
                      ? 'Mientras pasa la pausa breve de Compass Vision, usa estas opciones al instante:'
                      : 'While Compass Vision cools down briefly, use these instant free options:'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleGenerate(undefined, undefined, 'vector-svg')}
                      className="px-2.5 py-1.5 rounded-lg bg-[#168BCE] text-white font-medium inline-flex items-center gap-1"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>{language === 'es' ? 'Crear SVG gratis' : 'Create Free SVG'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleGenerate(undefined, undefined, 'web-photos')}
                      className="px-2.5 py-1.5 rounded-lg glass-surface font-medium inline-flex items-center gap-1"
                    >
                      <Globe className="w-3 h-3" />
                      <span>{language === 'es' ? 'Buscar fotos reales' : 'Search Web Photos'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Canvas + Gallery */}
        <div className="space-y-5">
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            {isGenerating ? (
              <div className="aspect-video rounded-2xl glass-surface flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#168BCE]" />
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {studioMode === 'web-photos'
                    ? language === 'es'
                      ? 'Buscando fotos reales...'
                      : 'Searching real web photos...'
                    : studioMode === 'vector-svg'
                      ? language === 'es'
                        ? 'Creando ilustración vectorial SVG gratis...'
                        : 'Creating free vector SVG artwork...'
                      : language === 'es'
                        ? `Creando imagen con ${IMAGE_MODELS.find((m) => m.id === imageModel)?.label || 'Compass Vision'}...`
                        : `Generating image with ${IMAGE_MODELS.find((m) => m.id === imageModel)?.label || 'Compass Vision'}...`}
                </p>
              </div>
            ) : studioMode === 'web-photos' && webPhotos.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-medium inline-flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-[#168BCE]" />
                    <span>{language === 'es' ? 'Resultados reales en la web' : 'Real Web Photo Results'}</span>
                  </span>
                  {webSources.find((s) => s.uri.includes('google.com/search')) && (
                    <a
                      href={webSources.find((s) => s.uri.includes('google.com/search'))!.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#168BCE] dark:text-[#50DDE0] hover:underline"
                    >
                      <span>Google Images</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {webPhotos.map((photo, idx) => (
                    <div
                      key={`${photo.imageUrl}-${idx}`}
                      className="rounded-2xl overflow-hidden border border-white/60 dark:border-white/10 glass-surface flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-slate-900/5 overflow-hidden">
                        <img
                          src={photo.proxyUrl}
                          alt={photo.sourceTitle}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                        <a
                          href={photo.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate text-[#075B9E] dark:text-[#50DDE0] hover:underline inline-flex items-center gap-1"
                        >
                          <span className="truncate">{photo.sourceTitle}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDownloadWebPhoto(photo)}
                          title={t.image.download}
                          className="p-1.5 rounded-lg glass-surface hover:text-[#168BCE] shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : selectedImage ? (
              <>
                <div className="rounded-2xl overflow-hidden bg-slate-900/5 dark:bg-slate-950/40 flex items-center justify-center max-h-[480px]">
                  <img
                    src={selectedImage.fullDataUrl || selectedImage.thumbnailDataUrl}
                    alt={selectedImage.prompt}
                    referrerPolicy="no-referrer"
                    className="max-h-[480px] w-auto object-contain rounded-xl"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium truncate">{selectedImage.prompt}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedImage.style} · {selectedImage.aspectRatio} · {selectedImage.model}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleGenerate(selectedImage.prompt)}
                      className="glass-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t.image.regenerate}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownload(selectedImage)}
                      className="compass-gradient-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.image.download}</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="aspect-video rounded-2xl glass-surface flex flex-col items-center justify-center text-center p-8 space-y-2">
                <ImageIcon className="w-9 h-9 text-[#168BCE]/60" />
                <p className="text-sm text-slate-600 dark:text-slate-300">{t.image.emptyGallery}</p>
              </div>
            )}
          </div>

          {images.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold">{t.image.gallery}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {images.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedImage(item)}
                    className={`group relative rounded-2xl overflow-hidden glass-panel p-1.5 cursor-pointer transition-all ${
                      selectedImage?.id === item.id ? 'ring-2 ring-[#168BCE]' : ''
                    }`}
                  >
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.prompt}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-cover rounded-xl"
                    />
                    <button
                      type="button"
                      aria-label="Delete image"
                      onClick={(e) => {
                        e.stopPropagation();
                        void removeImage(item.id);
                        if (selectedImage?.id === item.id) setSelectedImage(null);
                      }}
                      className="opacity-0 group-hover:opacity-100 absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-red-600 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

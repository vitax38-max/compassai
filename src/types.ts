export type AppSection =
  | 'home'
  | 'chat'
  | 'code'
  | 'image'
  | 'builder'
  | 'projects'
  | 'library'
  | 'settings'
  | 'create'
  | 'profile';

export type ProjectType =
  | 'web-app'
  | 'website'
  | 'web-game'
  | 'android-compose'
  | 'tool'
  | 'interactive-ui';

export type ThemeMode = 'light' | 'dark';
export type LanguageCode = 'en' | 'es';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  theme: ThemeMode;
  language: LanguageCode;
  preferredModel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatConversation {
  id: string;
  ownerId: string;
  title: string;
  model: string;
  lastMessagePreview: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface InteractiveWindowArtifact {
  id: string;
  title: string;
  description: string;
  html: string;
}

export interface ChatGeneratedImageArtifact {
  prompt: string;
  style: string;
  aspectRatio: string;
  model: string;
  imageDataUrl: string;
}

export interface GoogleImageResult {
  imageUrl: string;
  proxyUrl: string;
  sourceUrl: string;
  sourceTitle: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  chatId: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  attachmentName?: string;
  attachmentPreview?: string;
  interactiveWindow?: InteractiveWindowArtifact;
  generatedImage?: ChatGeneratedImageArtifact;
  googleImages?: GoogleImageResult[];
  groundingSources?: GroundingSource[];
  toolNotice?: string;
  createdAtMs: number;
}

export interface CodeIssue {
  severity: string;
  lineHint: string;
  message: string;
  fixSummary: string;
}

export interface CodeSnippet {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  language: string;
  code: string;
  notes?: string;
  model: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface GeneratedImageItem {
  id: string;
  ownerId: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  model: string;
  thumbnailDataUrl: string;
  fullDataUrl?: string;
  createdAtMs: number;
}

export interface ProjectFile {
  id: string;
  ownerId?: string;
  projectId?: string;
  path: string;
  language: string;
  content: string;
  updatedAtMs?: number;
}

export interface ProjectHistoryEntry {
  id: string;
  ownerId: string;
  projectId: string;
  summary: string;
  instruction: string;
  createdAtMs: number;
}

export interface CompassProject {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  projectType: ProjectType;
  entryFile: string;
  fileCount: number;
  createdAtMs: number;
  updatedAtMs: number;
  files?: ProjectFile[];
  history?: ProjectHistoryEntry[];
}

export interface DownloadedAsset {
  id: string;
  ownerId: string;
  title: string;
  fileName: string;
  category: 'code' | 'project' | 'image';
  sourceId: string;
  createdAtMs: number;
}

export type CompassFocusMode = 'balanced' | 'step-by-step' | 'expert' | 'concise';

export interface BuilderDraftImport {
  name: string;
  description: string;
  projectType: ProjectType;
  files: ProjectFile[];
}

export const TEXT_MODELS = [
  {
    id: 'auto',
    label: 'Compass Auto',
    shortLabel: 'Auto',
    tier: 'Inteligente · Gratis',
    description: 'Elige automáticamente el mejor motor de Compass según tu tarea y evita límites de uso.',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Compass High',
    shortLabel: 'High',
    tier: 'Visión & Código · Gratis',
    description: 'Alta precisión para código, apps multiarchivo, análisis de imágenes y ventanas interactivas.',
  },
  {
    id: 'free-pollinations-gpt',
    label: 'Compass Pulse',
    shortLabel: 'Pulse',
    tier: 'Flujo Abierto · Gratis',
    description: 'Motor ágil independiente ideal para conversación continua, ideas y segundas opiniones.',
  },
  {
    id: 'hf-qwen-free',
    label: 'Compass Deep',
    shortLabel: 'Deep',
    tier: 'Lógica · Gratis',
    description: 'Motor analítico de respaldo orientado a estructura técnica, razonamiento y código.',
  },
] as const;

export const VALID_TEXT_MODEL_IDS = new Set<string>(TEXT_MODELS.map((m) => m.id));

export function normalizeTextModelId(id?: string | null): string {
  if (id && VALID_TEXT_MODEL_IDS.has(id)) {
    return id;
  }
  return 'auto';
}

export const IMAGE_MODELS = [
  {
    id: 'auto-image',
    label: 'Compass Vision Auto',
    tier: 'Auto · Gratis',
    description: 'Genera imágenes con Compass Vision o ilustración vectorial SVG instantánea.',
  },
  {
    id: 'pollinations-free',
    label: 'Compass Vision Studio',
    tier: 'Render · Gratis',
    description: 'Generación visual directa de alta calidad sin costo ni claves adicionales.',
  },
] as const;

export type CompassVoiceId = 'aria' | 'mateo' | 'sofia' | 'diego' | 'bruno';

export const COMPASS_VOICES: ReadonlyArray<{
  id: CompassVoiceId;
  label: string;
  toneEs: string;
  toneEn: string;
}> = [
  { id: 'aria', label: 'Aria · Clara', toneEs: 'Natural y luminosa', toneEn: 'Warm & articulate' },
  { id: 'mateo', label: 'Mateo · Ágil', toneEs: 'Cercana y dinámica', toneEn: 'Friendly & energetic' },
  { id: 'sofia', label: 'Sofía · Calma', toneEs: 'Suave y serena', toneEn: 'Calm & smooth' },
  { id: 'diego', label: 'Diego · Profunda', toneEs: 'Firme y pausada', toneEn: 'Steady & deep' },
  { id: 'bruno', label: 'Bruno · Estudio', toneEs: 'Expresiva y nítida', toneEn: 'Crisp & expressive' },
];


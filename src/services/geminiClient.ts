import {
  ChatGeneratedImageArtifact,
  CodeIssue,
  CompassFocusMode,
  GoogleImageResult,
  GroundingSource,
  InteractiveWindowArtifact,
  LanguageCode,
  ProjectFile,
  ProjectType,
} from '../types';

export interface ServerHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  hfConfigured?: boolean;
  safetyShieldActive?: boolean;
  ttsAvailable?: boolean;
  voices?: string[];
  textModels: string[];
  imageModels: string[];
}

export async function transcribeVoiceAudio(
  audioBase64: string,
  mimeType: string,
  language: LanguageCode
): Promise<string> {
  const res = await fetch('/api/voice/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType, language }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Voice transcription failed (${res.status})`);
  }
  return String(data.text || '').trim();
}

export async function fetchHealthStatus(): Promise<ServerHealthStatus> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Unable to reach Compass AI backend.');
  }
  return res.json();
}

export interface ChatStreamArtifacts {
  text: string;
  modelUsed?: string;
  interactiveWindow?: InteractiveWindowArtifact;
  generatedImage?: ChatGeneratedImageArtifact;
  googleImages?: GoogleImageResult[];
  groundingSources?: GroundingSource[];
  toolNotice?: string;
}

export interface StreamChatParams {
  messages: Array<{
    role: 'user' | 'model';
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
  }>;
  model: string;
  language: LanguageCode;
  focusMode?: CompassFocusMode;
  signal: AbortSignal;
  onUpdate: (artifacts: ChatStreamArtifacts) => void;
}

export async function streamGeminiChat({
  messages,
  model,
  language,
  focusMode = 'balanced',
  signal,
  onUpdate,
}: StreamChatParams): Promise<ChatStreamArtifacts> {
  const state: ChatStreamArtifacts = { text: '' };

  try {
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, model, language, focusMode }),
      signal,
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `Request failed with status ${res.status}`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      throw new Error('Streaming response body unavailable.');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let receivedDoneOrContent = false;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) continue;
        if (!trimmed.startsWith('data:')) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;

        const payload = JSON.parse(jsonStr);
        if (payload.error) {
          if (receivedDoneOrContent) {
            state.toolNotice = payload.error;
            onUpdate({ ...state });
            return state;
          }
          throw new Error(payload.error);
        }
        if (payload.chunk) {
          state.text += payload.chunk;
          receivedDoneOrContent = true;
          onUpdate({ ...state });
        }
        if (payload.interactiveWindow) {
          state.interactiveWindow = payload.interactiveWindow;
          receivedDoneOrContent = true;
          onUpdate({ ...state });
        }
        if (payload.generatedImage) {
          state.generatedImage = payload.generatedImage;
          state.toolNotice = undefined;
          receivedDoneOrContent = true;
          onUpdate({ ...state });
        }
        if (payload.googleImages) {
          state.googleImages = payload.googleImages;
          receivedDoneOrContent = true;
          onUpdate({ ...state });
        }
        if (payload.groundingSources) {
          state.groundingSources = payload.groundingSources;
          receivedDoneOrContent = true;
          onUpdate({ ...state });
        }
        if (payload.modelUsed) {
          state.modelUsed = String(payload.modelUsed);
          onUpdate({ ...state });
        }
        if (payload.toolNotice) {
          state.toolNotice = payload.toolNotice;
          receivedDoneOrContent = true;
          onUpdate({ ...state });
        }
        if (payload.done) {
          receivedDoneOrContent = true;
        }
      }
    }

    if (receivedDoneOrContent) {
      return state;
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    if (
      state.text ||
      state.interactiveWindow ||
      state.generatedImage ||
      (state.googleImages && state.googleImages.length > 0)
    ) {
      return state;
    }
    const fallbackRes = await fetch('/api/gemini/chat-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, model, language, focusMode }),
      signal,
    });
    const fallbackData = await fallbackRes.json().catch(() => ({}));
    if (!fallbackRes.ok) {
      throw new Error(fallbackData.error || (err instanceof Error ? err.message : 'Failed to reach Compass AI.'));
    }
    state.text = String(fallbackData.text || '');
    if (fallbackData.model) {
      state.modelUsed = String(fallbackData.model);
    }
    onUpdate({ ...state });
    return state;
  }

  return state;
}

export async function searchGoogleImagesApi(query: string): Promise<{
  images: GoogleImageResult[];
  sources: GroundingSource[];
  summaryText: string;
}> {
  const res = await fetch('/api/gemini/google-images', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Google Images search failed (${res.status})`);
  }
  return data;
}

export interface CodeStudioResponse {
  title: string;
  language: string;
  code: string;
  explanation: string;
  detectedIssues: CodeIssue[];
  model: string;
}

export async function callCodeStudio(params: {
  action: 'generate' | 'improve' | 'fix' | 'diagnose';
  prompt: string;
  language: string;
  existingCode?: string;
  errorContext?: string;
  model: string;
  outputLanguage: LanguageCode;
}): Promise<CodeStudioResponse> {
  const res = await fetch('/api/gemini/code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Code Studio error (${res.status})`);
  }
  return data;
}

export interface ImageStudioResponse {
  imageDataUrl: string;
  caption: string;
  model: string;
  aspectRatio: string;
  notice?: string;
}

export class ImageGenerationError extends Error {
  code?: string;
  requiresPaidKey?: boolean;
  constructor(message: string, code?: string, requiresPaidKey?: boolean) {
    super(message);
    this.code = code;
    this.requiresPaidKey = requiresPaidKey;
  }
}

export async function callImageStudio(params: {
  prompt: string;
  style: string;
  aspectRatio: string;
  model: string;
  referenceImageBase64?: string;
  referenceImageMimeType?: string;
}): Promise<ImageStudioResponse> {
  const res = await fetch('/api/gemini/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ImageGenerationError(
      data.error || `Image Studio error (${res.status})`,
      data.code,
      Boolean(data.requiresPaidKey)
    );
  }
  return data;
}

export async function callFreeVectorSvg(params: {
  prompt: string;
  style: string;
  aspectRatio: string;
}): Promise<ImageStudioResponse & { svg: string }> {
  const res = await fetch('/api/gemini/vector-svg', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Vector SVG generation failed (${res.status})`);
  }
  return data;
}

export interface AppBuilderResponse {
  name: string;
  description: string;
  projectType: ProjectType;
  entryFile: string;
  summary: string;
  files: ProjectFile[];
  model: string;
}

export async function callAppBuilder(params: {
  action: 'create' | 'modify' | 'regenerate-file';
  prompt: string;
  projectType: ProjectType;
  existingFiles?: ProjectFile[];
  targetFilePath?: string;
  model: string;
  outputLanguage: LanguageCode;
}): Promise<AppBuilderResponse> {
  const res = await fetch('/api/gemini/app-builder', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `App Builder error (${res.status})`);
  }
  return data;
}

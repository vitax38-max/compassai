import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  AppSection,
  BuilderDraftImport,
  ChatConversation,
  CodeSnippet,
  COMPASS_VOICES,
  CompassProject,
  CompassVoiceId,
  DownloadedAsset,
  GeneratedImageItem,
  LanguageCode,
  normalizeTextModelId,
  ThemeMode,
} from '../types';
import {
  clearAllUserChats,
  deleteChatConversation,
  deleteCodeSnippet,
  deleteGeneratedImage,
  deleteProjectDoc,
  duplicateProjectDoc,
  listChats,
  listCodeSnippets,
  listDownloads,
  listGeneratedImages,
  listProjects,
  recordDownloadAsset,
  renameProjectDoc,
  syncUserProfile,
  updateUserPreferences,
} from '../services/firestoreStore';
import { fetchHealthStatus, ServerHealthStatus } from '../services/geminiClient';
import { TRANSLATIONS } from '../i18n';

interface WorkspaceContextValue {
  user: User | null;
  authReady: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  preferredModel: string;
  setPreferredModel: (model: string) => void;
  preferredVoice: CompassVoiceId;
  setPreferredVoice: (voice: CompassVoiceId) => void;
  autoSpeakReplies: boolean;
  setAutoSpeakReplies: (enabled: boolean) => void;
  t: (typeof TRANSLATIONS)['en'];

  activeSection: AppSection;
  navigateTo: (section: AppSection) => void;
  pendingPrompt: string;
  setPendingPrompt: (val: string) => void;
  launchWithPrompt: (target: AppSection, prompt: string) => void;
  builderDraft: BuilderDraftImport | null;
  setBuilderDraft: React.Dispatch<React.SetStateAction<BuilderDraftImport | null>>;
  openHtmlInBuilder: (title: string, html: string, description?: string) => void;

  health: ServerHealthStatus | null;

  chats: ChatConversation[];
  snippets: CodeSnippet[];
  images: GeneratedImageItem[];
  projects: CompassProject[];
  downloads: DownloadedAsset[];
  dataLoading: boolean;

  activeChatId: string | null;
  setActiveChatId: (id: string | null) => void;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  activeSnippetId: string | null;
  setActiveSnippetId: (id: string | null) => void;

  refreshAllData: () => Promise<void>;
  setChats: React.Dispatch<React.SetStateAction<ChatConversation[]>>;
  setSnippets: React.Dispatch<React.SetStateAction<CodeSnippet[]>>;
  setImages: React.Dispatch<React.SetStateAction<GeneratedImageItem[]>>;
  setProjects: React.Dispatch<React.SetStateAction<CompassProject[]>>;
  removeChat: (chatId: string) => Promise<void>;
  clearChats: () => Promise<void>;
  removeSnippet: (snippetId: string) => Promise<void>;
  removeImage: (imageId: string) => Promise<void>;
  removeProject: (projectId: string) => Promise<void>;
  renameProject: (projectId: string, name: string, description: string) => Promise<void>;
  duplicateProject: (project: CompassProject) => Promise<CompassProject | null>;
  logDownload: (title: string, fileName: string, category: 'code' | 'project' | 'image', sourceId: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const LS_THEME = 'compass_theme';
const LS_LANG = 'compass_lang';
const LS_MODEL = 'compass_model';
const LS_VOICE = 'compass_voice';
const LS_AUTOSPEAK = 'compass_autospeak';

const VALID_VOICE_IDS = new Set<string>(COMPASS_VOICES.map((v) => v.id));

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(LS_THEME);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LS_LANG);
    return saved === 'es' ? 'es' : 'en';
  });
  const [preferredModel, setPreferredModelState] = useState<string>(() => {
    return normalizeTextModelId(localStorage.getItem(LS_MODEL));
  });
  const [preferredVoice, setPreferredVoiceState] = useState<CompassVoiceId>(() => {
    const saved = localStorage.getItem(LS_VOICE);
    return saved && VALID_VOICE_IDS.has(saved) ? (saved as CompassVoiceId) : 'aria';
  });
  const [autoSpeakReplies, setAutoSpeakRepliesState] = useState<boolean>(() => {
    return localStorage.getItem(LS_AUTOSPEAK) === 'true';
  });
  const userEditedModelRef = useRef(false);

  const [activeSection, setActiveSection] = useState<AppSection>('home');
  const [pendingPrompt, setPendingPrompt] = useState('');
  const [builderDraft, setBuilderDraft] = useState<BuilderDraftImport | null>(null);
  const [health, setHealth] = useState<ServerHealthStatus | null>(null);

  const [chats, setChats] = useState<ChatConversation[]>([]);
  const [snippets, setSnippets] = useState<CodeSnippet[]>([]);
  const [images, setImages] = useState<GeneratedImageItem[]>([]);
  const [projects, setProjects] = useState<CompassProject[]>([]);
  const [downloads, setDownloads] = useState<DownloadedAsset[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeSnippetId, setActiveSnippetId] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(LS_THEME, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(LS_LANG, language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem(LS_MODEL, preferredModel);
  }, [preferredModel]);

  useEffect(() => {
    fetchHealthStatus()
      .then(setHealth)
      .catch(() => setHealth({ ok: false, geminiConfigured: false, textModels: [], imageModels: [] }));
  }, []);

  const refreshAllDataForUid = useCallback(async (uid: string) => {
    setDataLoading(true);
    try {
      const [c, s, i, p, d] = await Promise.all([
        listChats(uid),
        listCodeSnippets(uid),
        listGeneratedImages(uid),
        listProjects(uid),
        listDownloads(uid),
      ]);
      setChats(c);
      setSnippets(s);
      setImages(i);
      setProjects(p);
      setDownloads(d);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          const profile = await syncUserProfile(firebaseUser, {
            theme,
            language,
            preferredModel,
          });
          setThemeState(profile.theme);
          setLanguageState(profile.language);
          if (!userEditedModelRef.current) {
            setPreferredModelState(normalizeTextModelId(profile.preferredModel));
          }
          await refreshAllDataForUid(firebaseUser.uid);
        } catch (err) {
          console.error('Error syncing workspace profile:', err);
        }
      } else {
        setChats([]);
        setSnippets([]);
        setImages([]);
        setProjects([]);
        setDownloads([]);
        setActiveChatId(null);
      }
    });
    return unsub;
  }, [refreshAllDataForUid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const persistPrefs = useCallback(
    async (nextTheme: ThemeMode, nextLang: LanguageCode, nextModel: string) => {
      if (user) {
        try {
          await updateUserPreferences(user.uid, {
            theme: nextTheme,
            language: nextLang,
            preferredModel: nextModel,
          });
        } catch (err) {
          console.error('Failed to persist user preferences:', err);
        }
      }
    },
    [user]
  );

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next);
      void persistPrefs(next, language, preferredModel);
    },
    [language, preferredModel, persistPrefs]
  );

  const setLanguage = useCallback(
    (next: LanguageCode) => {
      setLanguageState(next);
      void persistPrefs(theme, next, preferredModel);
    },
    [theme, preferredModel, persistPrefs]
  );

  const setPreferredModel = useCallback(
    (next: string) => {
      const normalized = normalizeTextModelId(next);
      userEditedModelRef.current = true;
      localStorage.setItem(LS_MODEL, normalized);
      setPreferredModelState(normalized);
      void persistPrefs(theme, language, normalized);
    },
    [theme, language, persistPrefs]
  );

  const setPreferredVoice = useCallback((next: CompassVoiceId) => {
    const clean: CompassVoiceId = VALID_VOICE_IDS.has(next) ? next : 'aria';
    localStorage.setItem(LS_VOICE, clean);
    setPreferredVoiceState(clean);
  }, []);

  const setAutoSpeakReplies = useCallback((enabled: boolean) => {
    localStorage.setItem(LS_AUTOSPEAK, enabled ? 'true' : 'false');
    setAutoSpeakRepliesState(enabled);
  }, []);

  const navigateTo = useCallback((section: AppSection) => {
    setActiveSection(section);
  }, []);

  const launchWithPrompt = useCallback((target: AppSection, prompt: string) => {
    setPendingPrompt(prompt);
    setActiveSection(target);
  }, []);

  const openHtmlInBuilder = useCallback((title: string, html: string, description?: string) => {
    setActiveProjectId(null);
    setBuilderDraft({
      name: title || 'Interactive Compass App',
      description: description || 'Imported from Compass AI interactive window',
      projectType: 'interactive-ui',
      files: [
        {
          id: `draft_${Date.now()}`,
          path: 'index.html',
          language: 'html',
          content: html,
        },
      ],
    });
    setActiveSection('builder');
  }, []);

  const refreshAllData = useCallback(async () => {
    if (!user) return;
    await refreshAllDataForUid(user.uid);
  }, [user, refreshAllDataForUid]);

  const removeChat = useCallback(
    async (chatId: string) => {
      if (user) {
        await deleteChatConversation(user.uid, chatId);
      }
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) setActiveChatId(null);
    },
    [user, activeChatId]
  );

  const clearChats = useCallback(async () => {
    if (user) {
      await clearAllUserChats(user.uid);
    }
    setChats([]);
    setActiveChatId(null);
  }, [user]);

  const removeSnippet = useCallback(
    async (snippetId: string) => {
      if (user) {
        await deleteCodeSnippet(snippetId);
      }
      setSnippets((prev) => prev.filter((s) => s.id !== snippetId));
      if (activeSnippetId === snippetId) setActiveSnippetId(null);
    },
    [user, activeSnippetId]
  );

  const removeImage = useCallback(
    async (imageId: string) => {
      if (user) {
        await deleteGeneratedImage(imageId);
      }
      setImages((prev) => prev.filter((i) => i.id !== imageId));
    },
    [user]
  );

  const removeProject = useCallback(
    async (projectId: string) => {
      if (user) {
        await deleteProjectDoc(user.uid, projectId);
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (activeProjectId === projectId) setActiveProjectId(null);
    },
    [user, activeProjectId]
  );

  const renameProject = useCallback(
    async (projectId: string, name: string, description: string) => {
      if (user) {
        await renameProjectDoc(projectId, name, description);
      }
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, name, description, updatedAtMs: Date.now() } : p))
      );
    },
    [user]
  );

  const duplicateProject = useCallback(
    async (project: CompassProject): Promise<CompassProject | null> => {
      if (!user) return null;
      const cloned = await duplicateProjectDoc(user.uid, project);
      setProjects((prev) => [cloned, ...prev]);
      return cloned;
    },
    [user]
  );

  const logDownload = useCallback(
    async (title: string, fileName: string, category: 'code' | 'project' | 'image', sourceId: string) => {
      if (user) {
        const saved = await recordDownloadAsset(user.uid, { title, fileName, category, sourceId });
        setDownloads((prev) => [saved, ...prev]);
      } else {
        setDownloads((prev) => [
          {
            id: `dl_${Date.now()}`,
            ownerId: 'guest',
            title,
            fileName,
            category,
            sourceId,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
      }
    },
    [user]
  );

  const t = TRANSLATIONS[language];

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        authReady,
        authError,
        signInWithGoogle,
        signOutUser,
        theme,
        setTheme,
        language,
        setLanguage,
        preferredModel,
        setPreferredModel,
        preferredVoice,
        setPreferredVoice,
        autoSpeakReplies,
        setAutoSpeakReplies,
        t,
        activeSection,
        navigateTo,
        pendingPrompt,
        setPendingPrompt,
        launchWithPrompt,
        builderDraft,
        setBuilderDraft,
        openHtmlInBuilder,
        health,
        chats,
        snippets,
        images,
        projects,
        downloads,
        dataLoading,
        activeChatId,
        setActiveChatId,
        activeProjectId,
        setActiveProjectId,
        activeSnippetId,
        setActiveSnippetId,
        refreshAllData,
        setChats,
        setSnippets,
        setImages,
        setProjects,
        removeChat,
        clearChats,
        removeSnippet,
        removeImage,
        removeProject,
        renameProject,
        duplicateProject,
        logDownload,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

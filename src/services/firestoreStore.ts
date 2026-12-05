import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import {
  ChatConversation,
  ChatMessage,
  CodeSnippet,
  CompassProject,
  DownloadedAsset,
  GeneratedImageItem,
  LanguageCode,
  ProjectFile,
  ProjectHistoryEntry,
  ProjectType,
  ThemeMode,
  UserProfile,
} from '../types';
import { createCompactThumbnail, deleteLocalImageBlob, getLocalImageBlob, saveLocalImageBlob } from './localMediaStore';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function makeId(prefix = 'id'): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`;
}

// --- User Profile ---
export async function syncUserProfile(user: User, defaults: { theme: ThemeMode; language: LanguageCode; preferredModel: string }): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        displayName: String(data.displayName || user.displayName || 'Creator'),
        email: String(data.email || user.email || ''),
        photoURL: data.photoURL ? String(data.photoURL) : user.photoURL || undefined,
        theme: data.theme === 'dark' ? 'dark' : 'light',
        language: data.language === 'es' ? 'es' : 'en',
        preferredModel: String(data.preferredModel || defaults.preferredModel),
      };
    }

    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 120),
      email: (user.email || '').slice(0, 254),
      theme: defaults.theme,
      language: defaults.language,
      preferredModel: defaults.preferredModel.slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      payload.photoURL = user.photoURL.slice(0, 1000);
    }

    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName: String(payload.displayName),
      email: String(payload.email),
      photoURL: user.photoURL || undefined,
      theme: defaults.theme,
      language: defaults.language,
      preferredModel: defaults.preferredModel,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: { theme: ThemeMode; language: LanguageCode; preferredModel: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme: prefs.theme,
      language: prefs.language,
      preferredModel: prefs.preferredModel.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Chats ---
export async function listChats(uid: string): Promise<ChatConversation[]> {
  const path = 'chats';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        title: String(data.title),
        model: String(data.model),
        lastMessagePreview: String(data.lastMessagePreview || ''),
        messageCount: Number(data.messageCount || 0),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createChat(uid: string, title: string, model: string): Promise<ChatConversation> {
  const id = makeId('chat');
  const path = `chats/${id}`;
  try {
    const safeTitle = title.trim().slice(0, 160) || 'New Conversation';
    const safeModel = model.slice(0, 80);
    await setDoc(doc(db, 'chats', id), {
      ownerId: uid,
      title: safeTitle,
      model: safeModel,
      lastMessagePreview: '',
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id,
      ownerId: uid,
      title: safeTitle,
      model: safeModel,
      lastMessagePreview: '',
      messageCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listChatMessages(uid: string, chatId: string): Promise<ChatMessage[]> {
  const path = `chats/${chatId}/messages`;
  try {
    const q = query(
      collection(db, 'chats', chatId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        chatId: String(data.chatId),
        role: data.role === 'model' ? 'model' : 'user',
        text: String(data.text || ''),
        attachmentName: data.attachmentName ? String(data.attachmentName) : undefined,
        attachmentPreview: data.attachmentPreview ? String(data.attachmentPreview) : undefined,
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function appendChatMessage(
  uid: string,
  chatId: string,
  msg: { role: 'user' | 'model'; text: string; attachmentName?: string; attachmentPreview?: string },
  chatMeta?: { title?: string; model: string; messageCount: number }
): Promise<ChatMessage> {
  const msgId = makeId('msg');
  const path = `chats/${chatId}/messages/${msgId}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      chatId,
      role: msg.role,
      text: msg.text.slice(0, 65000),
      createdAt: serverTimestamp(),
    };
    if (msg.attachmentName) {
      payload.attachmentName = msg.attachmentName.slice(0, 160);
    }
    if (msg.attachmentPreview) {
      payload.attachmentPreview = msg.attachmentPreview.slice(0, 120000);
    }

    await setDoc(doc(db, 'chats', chatId, 'messages', msgId), payload);

    if (chatMeta) {
      const updatePayload: Record<string, unknown> = {
        lastMessagePreview: msg.text.replace(/\s+/g, ' ').trim().slice(0, 300),
        messageCount: chatMeta.messageCount,
        model: chatMeta.model.slice(0, 80),
        updatedAt: serverTimestamp(),
      };
      if (chatMeta.title) {
        updatePayload.title = chatMeta.title.slice(0, 160);
      }
      await updateDoc(doc(db, 'chats', chatId), updatePayload);
    }

    return {
      id: msgId,
      ownerId: uid,
      chatId,
      role: msg.role,
      text: String(payload.text),
      attachmentName: msg.attachmentName,
      attachmentPreview: msg.attachmentPreview,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteChatConversation(uid: string, chatId: string): Promise<void> {
  const path = `chats/${chatId}`;
  try {
    const msgsSnap = await getDocs(
      query(collection(db, 'chats', chatId, 'messages'), where('ownerId', '==', uid), limit(200))
    );
    const batch = writeBatch(db);
    msgsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'chats', chatId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllUserChats(uid: string): Promise<void> {
  const chats = await listChats(uid);
  for (const chat of chats) {
    await deleteChatConversation(uid, chat.id);
  }
}

// --- Code Snippets ---
export async function listCodeSnippets(uid: string): Promise<CodeSnippet[]> {
  const path = 'codeSnippets';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        title: String(data.title),
        prompt: String(data.prompt || ''),
        language: String(data.language),
        code: String(data.code),
        notes: data.notes ? String(data.notes) : undefined,
        model: String(data.model),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCodeSnippet(
  uid: string,
  input: { id?: string; title: string; prompt: string; language: string; code: string; notes?: string; model: string }
): Promise<CodeSnippet> {
  const id = input.id || makeId('code');
  const path = `codeSnippets/${id}`;
  try {
    const ref = doc(db, 'codeSnippets', id);
    const now = Date.now();
    if (input.id) {
      await updateDoc(ref, {
        title: input.title.slice(0, 160),
        prompt: input.prompt.slice(0, 4000),
        language: input.language.slice(0, 40),
        code: input.code.slice(0, 200000),
        notes: (input.notes || '').slice(0, 4000),
        model: input.model.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        title: input.title.slice(0, 160),
        prompt: input.prompt.slice(0, 4000),
        language: input.language.slice(0, 40),
        code: input.code.slice(0, 200000),
        notes: (input.notes || '').slice(0, 4000),
        model: input.model.slice(0, 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id,
      ownerId: uid,
      title: input.title,
      prompt: input.prompt,
      language: input.language,
      code: input.code,
      notes: input.notes,
      model: input.model,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCodeSnippet(snippetId: string): Promise<void> {
  const path = `codeSnippets/${snippetId}`;
  try {
    await deleteDoc(doc(db, 'codeSnippets', snippetId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Generated Images ---
export async function listGeneratedImages(uid: string): Promise<GeneratedImageItem[]> {
  const path = 'generatedImages';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    const items = await Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        const localFull = await getLocalImageBlob(d.id);
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          prompt: String(data.prompt),
          style: String(data.style),
          aspectRatio: String(data.aspectRatio),
          model: String(data.model),
          thumbnailDataUrl: String(data.thumbnailDataUrl),
          fullDataUrl: localFull || String(data.thumbnailDataUrl),
          createdAtMs: toMillis(data.createdAt),
        };
      })
    );
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveGeneratedImage(
  uid: string,
  input: { prompt: string; style: string; aspectRatio: string; model: string; fullDataUrl: string }
): Promise<GeneratedImageItem> {
  const id = makeId('img');
  const path = `generatedImages/${id}`;
  try {
    const thumbnailDataUrl = await createCompactThumbnail(input.fullDataUrl);
    await saveLocalImageBlob(id, input.fullDataUrl);

    await setDoc(doc(db, 'generatedImages', id), {
      ownerId: uid,
      prompt: input.prompt.slice(0, 2000),
      style: input.style.slice(0, 60),
      aspectRatio: input.aspectRatio.slice(0, 16),
      model: input.model.slice(0, 80),
      thumbnailDataUrl: thumbnailDataUrl.slice(0, 150000),
      createdAt: serverTimestamp(),
    });

    return {
      id,
      ownerId: uid,
      prompt: input.prompt,
      style: input.style,
      aspectRatio: input.aspectRatio,
      model: input.model,
      thumbnailDataUrl,
      fullDataUrl: input.fullDataUrl,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteGeneratedImage(imageId: string): Promise<void> {
  const path = `generatedImages/${imageId}`;
  try {
    await deleteDoc(doc(db, 'generatedImages', imageId));
    await deleteLocalImageBlob(imageId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Projects ---
export async function listProjects(uid: string): Promise<CompassProject[]> {
  const path = 'projects';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        name: String(data.name),
        description: String(data.description || ''),
        projectType: (data.projectType as ProjectType) || 'web-app',
        entryFile: String(data.entryFile || 'index.html'),
        fileCount: Number(data.fileCount || 0),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadProjectDetails(uid: string, projectId: string): Promise<{ files: ProjectFile[]; history: ProjectHistoryEntry[] }> {
  const filesPath = `projects/${projectId}/files`;
  const historyPath = `projects/${projectId}/history`;
  try {
    const [filesSnap, histSnap] = await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'files'), where('ownerId', '==', uid), limit(60))),
      getDocs(query(collection(db, 'projects', projectId, 'history'), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(40))),
    ]);

    const files: ProjectFile[] = filesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        projectId: String(data.projectId),
        path: String(data.path),
        language: String(data.language),
        content: String(data.content),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });

    const history: ProjectHistoryEntry[] = histSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        projectId: String(data.projectId),
        summary: String(data.summary),
        instruction: String(data.instruction || ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });

    return { files, history };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `${filesPath} | ${historyPath}`);
  }
}

export async function saveFullProject(
  uid: string,
  input: {
    id?: string;
    name: string;
    description: string;
    projectType: ProjectType;
    entryFile: string;
    files: ProjectFile[];
    historySummary: string;
    historyInstruction: string;
  }
): Promise<CompassProject> {
  const projectId = input.id || makeId('proj');
  const path = `projects/${projectId}`;
  try {
    const projRef = doc(db, 'projects', projectId);
    const existingSnap = input.id ? await getDoc(projRef) : null;
    const isUpdate = Boolean(existingSnap && existingSnap.exists());

    if (isUpdate) {
      await updateDoc(projRef, {
        name: input.name.slice(0, 140),
        description: input.description.slice(0, 2000),
        entryFile: input.entryFile.slice(0, 200),
        fileCount: input.files.length,
        updatedAt: serverTimestamp(),
      });

      const oldFiles = await getDocs(query(collection(db, 'projects', projectId, 'files'), where('ownerId', '==', uid), limit(100)));
      const delBatch = writeBatch(db);
      oldFiles.docs.forEach((d) => delBatch.delete(d.ref));
      await delBatch.commit();
    } else {
      await setDoc(projRef, {
        ownerId: uid,
        name: input.name.slice(0, 140),
        description: input.description.slice(0, 2000),
        projectType: input.projectType,
        entryFile: input.entryFile.slice(0, 200),
        fileCount: input.files.length,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const writeFilesBatch = writeBatch(db);
    const savedFiles: ProjectFile[] = input.files.map((file, idx) => {
      const fileId = `file_${idx}_${makeId('f')}`;
      writeFilesBatch.set(doc(db, 'projects', projectId, 'files', fileId), {
        ownerId: uid,
        projectId,
        path: file.path.slice(0, 240),
        language: file.language.slice(0, 40),
        content: file.content.slice(0, 250000),
        updatedAt: serverTimestamp(),
      });
      return { ...file, id: fileId, ownerId: uid, projectId, updatedAtMs: Date.now() };
    });

    const histId = makeId('hist');
    writeFilesBatch.set(doc(db, 'projects', projectId, 'history', histId), {
      ownerId: uid,
      projectId,
      summary: input.historySummary.slice(0, 300),
      instruction: input.historyInstruction.slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    await writeFilesBatch.commit();

    const now = Date.now();
    return {
      id: projectId,
      ownerId: uid,
      name: input.name,
      description: input.description,
      projectType: input.projectType,
      entryFile: input.entryFile,
      fileCount: savedFiles.length,
      createdAtMs: now,
      updatedAtMs: now,
      files: savedFiles,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function renameProjectDoc(projectId: string, name: string, description: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      name: name.slice(0, 140),
      description: description.slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProjectDoc(uid: string, projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const [filesSnap, histSnap] = await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'files'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'projects', projectId, 'history'), where('ownerId', '==', uid), limit(100))),
    ]);
    const batch = writeBatch(db);
    filesSnap.docs.forEach((d) => batch.delete(d.ref));
    histSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function duplicateProjectDoc(uid: string, source: CompassProject): Promise<CompassProject> {
  const details = source.files && source.files.length > 0 ? { files: source.files } : await loadProjectDetails(uid, source.id);
  return saveFullProject(uid, {
    name: `${source.name} (Copy)`.slice(0, 140),
    description: source.description,
    projectType: source.projectType,
    entryFile: source.entryFile,
    files: details.files,
    historySummary: `Duplicated from ${source.name}`,
    historyInstruction: 'Duplicate project',
  });
}

// --- Downloads ---
export async function listDownloads(uid: string): Promise<DownloadedAsset[]> {
  const path = 'downloads';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        title: String(data.title),
        fileName: String(data.fileName),
        category: data.category === 'image' ? 'image' : data.category === 'project' ? 'project' : 'code',
        sourceId: String(data.sourceId || ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordDownloadAsset(
  uid: string,
  input: { title: string; fileName: string; category: 'code' | 'project' | 'image'; sourceId: string }
): Promise<DownloadedAsset> {
  const id = makeId('dl');
  const path = `downloads/${id}`;
  try {
    await setDoc(doc(db, 'downloads', id), {
      ownerId: uid,
      title: input.title.slice(0, 160),
      fileName: input.fileName.slice(0, 200),
      category: input.category,
      sourceId: input.sourceId.slice(0, 128),
      createdAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      title: input.title,
      fileName: input.fileName,
      category: input.category,
      sourceId: input.sourceId,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

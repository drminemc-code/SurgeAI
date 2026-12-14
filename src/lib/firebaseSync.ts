import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type { DesignThemeId, StylePreset, UserMemory } from '../types/surge';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

export async function ensureUserProfile(
  user: User,
  defaults: {
    preferredDesign: DesignThemeId;
    favoriteModelIds: string[];
  },
): Promise<{ preferredDesign?: DesignThemeId; favoriteModelIds?: string[] }> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeName = (
    user.displayName?.trim() ||
    user.email?.split('@')[0] ||
    'SurgeAI User'
  ).slice(0, 80);
  const safePhoto = user.photoURL?.trim() ? user.photoURL.trim().slice(0, 500) : undefined;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: safeName,
        ...(safePhoto ? { photoUrl: safePhoto } : {}),
        preferredDesign: defaults.preferredDesign,
        favoriteModelIds: defaults.favoriteModelIds.slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {};
    }
    const data = snap.data();
    return {
      preferredDesign: data.preferredDesign as DesignThemeId | undefined,
      favoriteModelIds: Array.isArray(data.favoriteModelIds)
        ? (data.favoriteModelIds as string[])
        : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveUserPreferences(
  userId: string,
  prefs: {
    preferredDesign?: DesignThemeId;
    favoriteModelIds?: string[];
  },
): Promise<void> {
  const userPath = `users/${userId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (prefs.preferredDesign) {
      payload.preferredDesign = prefs.preferredDesign;
    }
    if (prefs.favoriteModelIds) {
      payload.favoriteModelIds = prefs.favoriteModelIds.slice(0, 40);
    }
    await updateDoc(doc(db, 'users', userId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export function subscribeUserMemories(
  userId: string,
  onData: (memories: UserMemory[]) => void,
): Unsubscribe {
  const memPath = `users/${userId}/memories`;
  const q = query(
    collection(db, 'users', userId, 'memories'),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: UserMemory[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title ?? ''),
          content: String(data.content ?? ''),
          category: (data.category as UserMemory['category']) ?? 'preference',
          enabled: Boolean(data.enabled),
          createdAt: toIsoString(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, memPath);
    },
  );
}

export async function createUserMemory(
  userId: string,
  memory: Omit<UserMemory, 'id' | 'createdAt'>,
): Promise<string> {
  const memId = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const memPath = `users/${userId}/memories/${memId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'memories', memId), {
      ownerId: userId,
      title: memory.title.trim().slice(0, 100),
      content: memory.content.trim().slice(0, 600),
      category: memory.category,
      enabled: memory.enabled,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return memId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, memPath);
  }
}

export async function updateUserMemoryEnabled(
  userId: string,
  memoryId: string,
  enabled: boolean,
): Promise<void> {
  const memPath = `users/${userId}/memories/${memoryId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'memories', memoryId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, memPath);
  }
}

export async function removeUserMemory(userId: string, memoryId: string): Promise<void> {
  const memPath = `users/${userId}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, memPath);
  }
}

export function subscribeUserCustomStyles(
  userId: string,
  onData: (styles: StylePreset[]) => void,
): Unsubscribe {
  const path = `users/${userId}/customStyles`;
  const q = query(
    collection(db, 'users', userId, 'customStyles'),
    orderBy('createdAt', 'desc'),
    limit(30),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StylePreset[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          category: (data.category as StylePreset['category']) ?? 'design',
          description: String(data.description ?? ''),
          promptDirective: String(data.promptDirective ?? ''),
          isBuiltin: false,
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function saveUserCustomStyle(
  userId: string,
  style: Omit<StylePreset, 'id' | 'isBuiltin'>,
): Promise<string> {
  const styleId = `custom_style_${Date.now()}`;
  const path = `users/${userId}/customStyles/${styleId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'customStyles', styleId), {
      ownerId: userId,
      name: style.name.trim().slice(0, 80),
      category: style.category,
      description: style.description.trim().slice(0, 240),
      promptDirective: style.promptDirective.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return styleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeUserCustomStyle(
  userId: string,
  styleId: string,
): Promise<void> {
  const path = `users/${userId}/customStyles/${styleId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'customStyles', styleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

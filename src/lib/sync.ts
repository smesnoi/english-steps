import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useWordStore } from '@/store/useWordStore';
import { STORAGE_KEYS, saveToStorage } from '@/utils/storage';

let currentUser: User | null = null;
let unsubscribeStore: (() => void) | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;

const SYNC_DEBOUNCE_MS = 800;

function scheduleSync(): void {
  if (!currentUser) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    void pushToCloud();
  }, SYNC_DEBOUNCE_MS);
}

async function pushToCloud(): Promise<void> {
  if (!currentUser) return;
  console.log('[sync] pushToCloud', currentUser.uid);
  const { words, srs, dailyStats } = useWordStore.getState();
  try {
    await setDoc(
      doc(db, 'users', currentUser.uid),
      { words, srs, dailyStats, updatedAt: serverTimestamp() },
      { merge: true },
    );
    console.log('[sync] saved OK');
  } catch (error) {
    console.warn('[sync] Не удалось сохранить прогресс в облако', error);
  }
}

async function pullFromCloud(user: User): Promise<void> {
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) {
      await pushToCloud();
      return;
    }
    const data = snap.data();
    const words = Array.isArray(data.words) ? data.words : [];
    const srs = data.srs && typeof data.srs === 'object' ? data.srs : {};
    const dailyStats =
      data.dailyStats && typeof data.dailyStats === 'object' ? data.dailyStats : {};

    useWordStore.setState({ words, srs, dailyStats, hydrated: true });
    saveToStorage(STORAGE_KEYS.words, words);
    saveToStorage(STORAGE_KEYS.srs, srs);
    saveToStorage(STORAGE_KEYS.dailyStats, dailyStats);
    saveToStorage(STORAGE_KEYS.seeded, true);
  } catch (error) {
    console.warn('[sync] Не удалось загрузить прогресс из облака', error);
  }
}

function subscribeStore(): void {
  if (unsubscribeStore) return;

  let lastWords = useWordStore.getState().words;
  let lastSrs = useWordStore.getState().srs;
  let lastStats = useWordStore.getState().dailyStats;

  unsubscribeStore = useWordStore.subscribe((state) => {
    if (!currentUser) return;
    if (
      state.words !== lastWords ||
      state.srs !== lastSrs ||
      state.dailyStats !== lastStats
    ) {
      lastWords = state.words;
      lastSrs = state.srs;
      lastStats = state.dailyStats;
      scheduleSync();
    }
  });
}

export function initSync(): void {
  if (initialized) return;
  initialized = true;

  onAuthStateChanged(auth, async (user) => {
    console.log('[sync] auth changed', user?.uid ?? null);
    currentUser = user;
    if (user) {
      subscribeStore();
      await pullFromCloud(user);
    } else if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
  });
}
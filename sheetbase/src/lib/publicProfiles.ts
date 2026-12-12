import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { AccountRole, FIXED_ADMIN_USERNAME, PublicUserSummary } from './auth';
import { db, handleFirestoreError, OperationType } from './firebase';

export const PUBLIC_PROFILES_COLLECTION = 'publicProfiles';
export const CREDIT_KEY_PREFIX = 'portal_user_credit_v1_';
export const ONLINE_TIMEOUT_MS = 150_000; // 2.5 minutes
export const HEARTBEAT_INTERVAL_MS = 60_000; // 1 minute

export interface PublicProfileEntry {
  username: string;
  displayName: string;
  role: AccountRole;
  credit: number;
  isOnline: boolean;
  lastSeenAtMs: number;
}

export function getLocalUserCredit(username: string): number {
  try {
    const raw = localStorage.getItem(`${CREDIT_KEY_PREFIX}${username.toLowerCase()}`);
    if (raw === null) return 0;
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? Math.min(1000000000, Math.floor(num)) : 0;
  } catch {
    return 0;
  }
}

export function setLocalUserCredit(username: string, credit: number): number {
  const safeCredit = sanitizeCredit(credit);
  try {
    localStorage.setItem(`${CREDIT_KEY_PREFIX}${username.toLowerCase()}`, String(safeCredit));
  } catch {
    // Ignore storage quota errors
  }
  return safeCredit;
}

function sanitizeDisplayName(name: string, fallback: string): string {
  const trimmed = name.trim();
  if (!trimmed) return fallback.slice(0, 64);
  return trimmed.slice(0, 64);
}

function sanitizeCredit(credit: number): number {
  if (!Number.isFinite(credit) || credit < 0) return 0;
  return Math.min(1000000000, Math.floor(credit));
}

function normalizeProfileId(username: string): string | null {
  const id = username.trim().toLowerCase();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(id)) return null;
  return id;
}

export async function upsertPublicProfile(entry: {
  username: string;
  displayName: string;
  role?: AccountRole;
  credit?: number;
  isOnline?: boolean;
}): Promise<void> {
  const profileId = normalizeProfileId(entry.username);
  if (!profileId) return;

  const role: AccountRole = profileId === FIXED_ADMIN_USERNAME ? 'admin' : 'member';
  const displayName = sanitizeDisplayName(entry.displayName, profileId);
  const isOnline = typeof entry.isOnline === 'boolean' ? entry.isOnline : true;
  const path = `${PUBLIC_PROFILES_COLLECTION}/${profileId}`;

  try {
    const ref = doc(db, PUBLIC_PROFILES_COLLECTION, profileId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      if (typeof entry.credit === 'number') {
        const nextCredit = sanitizeCredit(entry.credit);
        setLocalUserCredit(profileId, nextCredit);
        await updateDoc(ref, {
          displayName,
          credit: nextCredit,
          isOnline,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingCredit =
          typeof existingData.credit === 'number' && Number.isFinite(existingData.credit)
            ? sanitizeCredit(existingData.credit)
            : getLocalUserCredit(profileId);
        setLocalUserCredit(profileId, existingCredit);

        await updateDoc(ref, {
          displayName,
          isOnline,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      const initialCredit = sanitizeCredit(
        typeof entry.credit === 'number' ? entry.credit : getLocalUserCredit(profileId)
      );
      setLocalUserCredit(profileId, initialCredit);

      await setDoc(ref, {
        username: profileId,
        displayName,
        role,
        credit: initialCredit,
        isOnline,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpdateUserCredit(
  target: { username: string; displayName: string; role?: AccountRole; isOnline?: boolean },
  rawCredit: number
): Promise<number> {
  const profileId = normalizeProfileId(target.username);
  const safeCredit = setLocalUserCredit(target.username, rawCredit);
  if (!profileId) {
    return safeCredit;
  }

  const resolvedRole: AccountRole = profileId === FIXED_ADMIN_USERNAME ? 'admin' : 'member';
  const path = `${PUBLIC_PROFILES_COLLECTION}/${profileId}`;
  try {
    const ref = doc(db, PUBLIC_PROFILES_COLLECTION, profileId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      await updateDoc(ref, {
        displayName: sanitizeDisplayName(
          typeof existingData.displayName === 'string'
            ? existingData.displayName
            : target.displayName,
          profileId
        ),
        credit: safeCredit,
        isOnline:
          typeof existingData.isOnline === 'boolean'
            ? existingData.isOnline
            : Boolean(target.isOnline),
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        username: profileId,
        displayName: sanitizeDisplayName(target.displayName, profileId),
        role: resolvedRole,
        credit: safeCredit,
        isOnline: Boolean(target.isOnline),
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  return safeCredit;
}

export async function setPresenceStatus(
  entry: { username: string; displayName: string; role?: AccountRole },
  isOnline: boolean
): Promise<void> {
  await upsertPublicProfile({
    username: entry.username,
    displayName: entry.displayName,
    role: entry.role,
    isOnline,
  }).catch(() => {});
}

export async function setPresenceOffline(username: string): Promise<void> {
  const profileId = normalizeProfileId(username);
  if (!profileId) return;
  try {
    const ref = doc(db, PUBLIC_PROFILES_COLLECTION, profileId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      isOnline: false,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore offline errors during sign-out
  }
}

export async function syncLocalProfilesToCloud(
  localUsers: PublicUserSummary[],
  currentUsername?: string
): Promise<void> {
  const currentLower = currentUsername?.toLowerCase();
  await Promise.all(
    localUsers.map(async (u) => {
      const profileId = normalizeProfileId(u.username);
      if (!profileId) return;
      try {
        const ref = doc(db, PUBLIC_PROFILES_COLLECTION, profileId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await upsertPublicProfile({
            username: profileId,
            displayName: u.displayName,
            role: u.role,
            credit: getLocalUserCredit(profileId),
            isOnline: profileId === currentLower,
          });
        }
      } catch (error) {
        console.warn('Could not sync local profile to Firestore:', error);
      }
    })
  );
}

function toMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number') return val;
  return 0;
}

export function subscribePublicProfiles(
  onUpdate: (profiles: PublicProfileEntry[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const path = PUBLIC_PROFILES_COLLECTION;
  const q = query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PublicProfileEntry[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.username !== 'string' || typeof data.displayName !== 'string') {
          return;
        }
        const username = data.username;
        const role: AccountRole =
          username.toLowerCase() === FIXED_ADMIN_USERNAME ? 'admin' : 'member';
        const credit =
          typeof data.credit === 'number' && Number.isFinite(data.credit) && data.credit >= 0
            ? Math.floor(data.credit)
            : 0;
        setLocalUserCredit(username, credit);
        const isOnline = Boolean(data.isOnline);
        const lastSeenAtMs = toMillis(data.lastSeenAt) || toMillis(data.updatedAt);
        items.push({
          username,
          displayName: data.displayName,
          role,
          credit,
          isOnline,
          lastSeenAtMs,
        });
      });

      items.sort((a, b) => {
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        if (b.credit !== a.credit) return b.credit - a.credit;
        return a.displayName.localeCompare(b.displayName);
      });

      onUpdate(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

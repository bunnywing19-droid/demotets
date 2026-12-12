import { setPresenceOffline, upsertPublicProfile } from './publicProfiles';

export type AccountRole = 'admin' | 'member';

export interface UserRecord {
  username: string;
  displayName: string;
  role: AccountRole;
  passwordHash: string;
  salt: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface PublicUserSummary {
  username: string;
  displayName: string;
  role: AccountRole;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface ActivityEntry {
  id: string;
  username: string;
  action:
    | 'sign_in'
    | 'sign_up'
    | 'password_reset'
    | 'password_change'
    | 'profile_update'
    | 'sign_out';
  timestamp: string;
  deviceLabel: string;
}

export interface SessionInfo {
  username: string;
  displayName: string;
  role: AccountRole;
  loginAt: string;
  remembered: boolean;
}

const USERS_KEY = 'portal_auth_users_v1';
const ACTIVITY_KEY = 'portal_auth_activity_v1';
const SESSION_LOCAL_KEY = 'portal_auth_session_v1';
const SESSION_TEMP_KEY = 'portal_auth_session_temp_v1';

export const FIXED_ADMIN_USERNAME = 'minigamepx888';
const FIXED_ADMIN_INITIAL_PASSWORD = '123456';

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(arr);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(buffer));
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'เบราว์เซอร์เว็บ';
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Microsoft Edge';
  if (/Chrome\//.test(ua)) return 'Google Chrome';
  if (/Firefox\//.test(ua)) return 'Mozilla Firefox';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'เบราว์เซอร์เว็บ';
}

function normalizeUser(raw: Partial<UserRecord> & { username: string; passwordHash: string; salt: string }): UserRecord {
  const isFixedAdmin = raw.username.toLowerCase() === FIXED_ADMIN_USERNAME;
  return {
    username: raw.username,
    displayName: raw.displayName || raw.username,
    role: isFixedAdmin ? 'admin' : 'member',
    passwordHash: raw.passwordHash,
    salt: raw.salt,
    createdAt: raw.createdAt || new Date().toISOString(),
    lastLoginAt: raw.lastLoginAt ?? null,
  };
}

function readUsers(): UserRecord[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.username === 'string')
      .map((item) => normalizeUser(item));
  } catch {
    return [];
  }
}

function writeUsers(users: UserRecord[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getActivityLog(username?: string): ActivityEntry[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (!raw) return [];
    const list: ActivityEntry[] = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    const filtered = username
      ? list.filter((item) => item.username.toLowerCase() === username.toLowerCase())
      : list;
    return filtered.slice(0, 30);
  } catch {
    return [];
  }
}

function recordActivity(username: string, action: ActivityEntry['action']): void {
  const list = getActivityLog();
  const entry: ActivityEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    username,
    action,
    timestamp: new Date().toISOString(),
    deviceLabel: detectDeviceLabel(),
  };
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify([entry, ...list].slice(0, 60)));
}

/**
 * Ensures the single fixed admin account (minigamepx888 / 123456) exists
 * without overwriting its password if the admin has already changed it.
 */
export async function ensureFixedAdminAccount(): Promise<void> {
  const users = readUsers();
  const existingIndex = users.findIndex(
    (u) => u.username.toLowerCase() === FIXED_ADMIN_USERNAME
  );
  if (existingIndex === -1) {
    const salt = generateSalt();
    const passwordHash = await hashPassword(FIXED_ADMIN_INITIAL_PASSWORD, salt);
    users.unshift({
      username: FIXED_ADMIN_USERNAME,
      displayName: 'ผู้ดูแลระบบ',
      role: 'admin',
      passwordHash,
      salt,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    });
    writeUsers(users);
  } else if (users[existingIndex].role !== 'admin') {
    users[existingIndex] = { ...users[existingIndex], role: 'admin' };
    writeUsers(users);
  }
}

export function getRoleLabel(role: AccountRole): string {
  return role === 'admin' ? 'แอดมิน' : 'สมาชิกทั่วไป';
}

export function getActiveSession(): SessionInfo | null {
  try {
    const raw =
      sessionStorage.getItem(SESSION_TEMP_KEY) ?? localStorage.getItem(SESSION_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionInfo>;
    if (!parsed?.username) return null;
    const role: AccountRole =
      parsed.username.toLowerCase() === FIXED_ADMIN_USERNAME ? 'admin' : 'member';
    return {
      username: parsed.username,
      displayName: parsed.displayName || parsed.username,
      role,
      loginAt: parsed.loginAt || new Date().toISOString(),
      remembered: Boolean(parsed.remembered),
    };
  } catch {
    return null;
  }
}

function saveSession(session: SessionInfo): void {
  sessionStorage.removeItem(SESSION_TEMP_KEY);
  localStorage.removeItem(SESSION_LOCAL_KEY);
  const serialized = JSON.stringify(session);
  if (session.remembered) {
    localStorage.setItem(SESSION_LOCAL_KEY, serialized);
  } else {
    sessionStorage.setItem(SESSION_TEMP_KEY, serialized);
  }
}

export function clearSession(username?: string): void {
  if (username) {
    recordActivity(username, 'sign_out');
    void setPresenceOffline(username);
  }
  sessionStorage.removeItem(SESSION_TEMP_KEY);
  localStorage.removeItem(SESSION_LOCAL_KEY);
}

export function getUserProfile(username: string): PublicUserSummary | null {
  const users = readUsers();
  const found = users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (!found) return null;
  return {
    username: found.username,
    displayName: found.displayName,
    role: found.role,
    createdAt: found.createdAt,
    lastLoginAt: found.lastLoginAt,
  };
}

export function listAllUsers(): PublicUserSummary[] {
  return readUsers()
    .map((u) => ({
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
    }))
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      return a.username.localeCompare(b.username);
    });
}

export interface AuthResult<T = SessionInfo> {
  ok: boolean;
  data?: T;
  error?: string;
}

export function validateUsernameFormat(username: string): string | null {
  const trimmed = username.trim();
  if (!trimmed) return 'กรุณากรอกชื่อผู้ใช้';
  if (!USERNAME_PATTERN.test(trimmed)) {
    return 'ชื่อผู้ใช้ต้องมีความยาว 3–32 ตัวอักษร ใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข จุด ขีดกลาง หรือขีดล่าง';
  }
  return null;
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
} {
  if (!password) return { score: 0, label: '' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10 || (/[a-zA-Z]/.test(password) && /\d/.test(password))) score += 1;
  if (/[^a-zA-Z0-9]/.test(password) && password.length >= 8) score += 1;
  const clamped = Math.min(3, Math.max(1, score)) as 1 | 2 | 3;
  const labels = {
    1: 'ระดับอ่อน',
    2: 'ระดับปานกลาง',
    3: 'ระดับแข็งแรง',
  };
  return { score: clamped, label: labels[clamped] };
}

export async function signInWithPassword(
  username: string,
  password: string,
  remember: boolean
): Promise<AuthResult> {
  await ensureFixedAdminAccount();
  const cleanUsername = username.trim();
  if (!cleanUsername) {
    return { ok: false, error: 'กรุณากรอกชื่อผู้ใช้' };
  }
  if (!password) {
    return { ok: false, error: 'กรุณากรอกรหัสผ่าน' };
  }

  const users = readUsers();
  const userIndex = users.findIndex((u) => u.username.toLowerCase() === cleanUsername.toLowerCase());
  if (userIndex === -1) {
    return { ok: false, error: 'ไม่พบชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }

  const user = users[userIndex];
  const candidateHash = await hashPassword(password, user.salt);
  if (candidateHash !== user.passwordHash) {
    return { ok: false, error: 'ไม่พบชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }

  const now = new Date().toISOString();
  users[userIndex] = { ...user, lastLoginAt: now };
  writeUsers(users);
  recordActivity(user.username, 'sign_in');

  const session: SessionInfo = {
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    loginAt: now,
    remembered: remember,
  };
  saveSession(session);
  void upsertPublicProfile({
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    isOnline: true,
  }).catch(() => {});
  return { ok: true, data: session };
}

export async function tryAutoSignInAdmin(
  username: string,
  password: string,
  remember: boolean
): Promise<SessionInfo | null> {
  const cleanUsername = username.trim();
  if (cleanUsername.toLowerCase() !== FIXED_ADMIN_USERNAME || !password) {
    return null;
  }

  await ensureFixedAdminAccount();
  const users = readUsers();
  const userIndex = users.findIndex(
    (u) => u.username.toLowerCase() === FIXED_ADMIN_USERNAME
  );
  if (userIndex === -1) return null;

  const user = users[userIndex];
  const candidateHash = await hashPassword(password, user.salt);
  if (candidateHash !== user.passwordHash) {
    return null;
  }

  const now = new Date().toISOString();
  users[userIndex] = { ...user, lastLoginAt: now };
  writeUsers(users);
  recordActivity(user.username, 'sign_in');

  const session: SessionInfo = {
    username: user.username,
    displayName: user.displayName,
    role: 'admin',
    loginAt: now,
    remembered: remember,
  };
  saveSession(session);
  void upsertPublicProfile({
    username: user.username,
    displayName: user.displayName,
    role: 'admin',
    isOnline: true,
  }).catch(() => {});
  return session;
}

export async function registerAccount(
  displayName: string,
  username: string,
  password: string,
  confirmPassword: string,
  role: AccountRole = 'member'
): Promise<AuthResult> {
  await ensureFixedAdminAccount();

  if (role === 'admin') {
    return {
      ok: false,
      error: 'บัญชีแอดมินมีได้เพียงบัญชีเดียวและกำหนดตายตัวไว้แล้ว ไม่สามารถสมัครใหม่ได้',
    };
  }

  const cleanDisplay = displayName.trim();
  const cleanUsername = username.trim();

  if (!cleanDisplay) {
    return { ok: false, error: 'กรุณากรอกชื่อที่แสดง' };
  }
  const usernameError = validateUsernameFormat(cleanUsername);
  if (usernameError) {
    return { ok: false, error: usernameError };
  }
  if (cleanUsername.toLowerCase() === FIXED_ADMIN_USERNAME) {
    return {
      ok: false,
      error: 'ชื่อผู้ใช้นี้สงวนไว้สำหรับบัญชีแอดมินระบบ ไม่สามารถใช้สมัครใหม่ได้',
    };
  }
  if (password.length < 6) {
    return { ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: 'รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน' };
  }

  const users = readUsers();
  if (users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
    return { ok: false, error: 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น' };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const now = new Date().toISOString();
  const newUser: UserRecord = {
    username: cleanUsername,
    displayName: cleanDisplay,
    role: 'member',
    passwordHash,
    salt,
    createdAt: now,
    lastLoginAt: now,
  };

  users.push(newUser);
  writeUsers(users);
  recordActivity(newUser.username, 'sign_up');

  const session: SessionInfo = {
    username: newUser.username,
    displayName: newUser.displayName,
    role: 'member',
    loginAt: now,
    remembered: true,
  };
  saveSession(session);
  void upsertPublicProfile({
    username: newUser.username,
    displayName: newUser.displayName,
    role: 'member',
    credit: 0,
    isOnline: true,
  }).catch(() => {});
  return { ok: true, data: session };
}

export async function resetPasswordForUser(
  username: string,
  newPassword: string,
  confirmPassword: string
): Promise<AuthResult<string>> {
  await ensureFixedAdminAccount();
  const cleanUsername = username.trim();
  if (!cleanUsername) {
    return { ok: false, error: 'กรุณากรอกชื่อผู้ใช้ที่ต้องการรีเซ็ต' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: 'รหัสผ่านใหม่และการยืนยันไม่ตรงกัน' };
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.username.toLowerCase() === cleanUsername.toLowerCase());
  if (idx === -1) {
    return { ok: false, error: 'ไม่พบบัญชีชื่อผู้ใช้นี้ในระบบ' };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  users[idx] = { ...users[idx], salt, passwordHash };
  writeUsers(users);
  recordActivity(users[idx].username, 'password_reset');
  return { ok: true, data: users[idx].username };
}

export async function updateDisplayName(
  username: string,
  newDisplayName: string
): Promise<AuthResult<SessionInfo>> {
  const clean = newDisplayName.trim();
  if (!clean) {
    return { ok: false, error: 'กรุณากรอกชื่อที่แสดง' };
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
  if (idx === -1) {
    return { ok: false, error: 'ไม่พบข้อมูลผู้ใช้' };
  }

  users[idx] = { ...users[idx], displayName: clean };
  writeUsers(users);
  recordActivity(users[idx].username, 'profile_update');

  const current = getActiveSession();
  const updated: SessionInfo = {
    username: users[idx].username,
    displayName: clean,
    role: users[idx].role,
    loginAt: current?.loginAt ?? new Date().toISOString(),
    remembered: current?.remembered ?? true,
  };
  saveSession(updated);
  void upsertPublicProfile({
    username: users[idx].username,
    displayName: clean,
    role: users[idx].role,
  }).catch(() => {});
  return { ok: true, data: updated };
}

export async function changeUserPassword(
  username: string,
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<AuthResult<true>> {
  if (!currentPassword) {
    return { ok: false, error: 'กรุณากรอกรหัสผ่านปัจจุบัน' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: 'รหัสผ่านใหม่และการยืนยันไม่ตรงกัน' };
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
  if (idx === -1) {
    return { ok: false, error: 'ไม่พบข้อมูลผู้ใช้' };
  }

  const user = users[idx];
  const verifyHash = await hashPassword(currentPassword, user.salt);
  if (verifyHash !== user.passwordHash) {
    return { ok: false, error: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' };
  }

  const newSalt = generateSalt();
  const newHash = await hashPassword(newPassword, newSalt);
  users[idx] = { ...user, salt: newSalt, passwordHash: newHash };
  writeUsers(users);
  recordActivity(user.username, 'password_change');
  return { ok: true, data: true };
}

export async function adminSetUserPassword(
  actorUsername: string,
  targetUsername: string,
  newPassword: string,
  confirmPassword: string
): Promise<AuthResult<true>> {
  const users = readUsers();
  const actor = users.find((u) => u.username.toLowerCase() === actorUsername.toLowerCase());
  if (!actor || actor.role !== 'admin') {
    return { ok: false, error: 'เฉพาะบัญชีแอดมินเท่านั้นที่สามารถเปลี่ยนรหัสผ่านให้บัญชีอื่นได้' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: 'รหัสผ่านใหม่และการยืนยันไม่ตรงกัน' };
  }

  const idx = users.findIndex((u) => u.username.toLowerCase() === targetUsername.toLowerCase());
  if (idx === -1) {
    return { ok: false, error: 'ไม่พบบัญชีที่ต้องการเปลี่ยนรหัสผ่าน' };
  }

  const newSalt = generateSalt();
  const newHash = await hashPassword(newPassword, newSalt);
  users[idx] = { ...users[idx], salt: newSalt, passwordHash: newHash };
  writeUsers(users);
  recordActivity(users[idx].username, 'password_change');
  return { ok: true, data: true };
}

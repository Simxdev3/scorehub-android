import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'scorehub_token';
const USER_KEY = 'scorehub_user';
const TOKEN_EXPIRY_KEY = 'scorehub_token_expiry';

// ── Token ─────────────────────────────────────────────────────────────────────

export async function setToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

// ── Token expiry ──────────────────────────────────────────────────────────────

/**
 * Stores an absolute expiry timestamp derived from the JWT's expiresIn (seconds).
 * Call this immediately after setToken() for any token with a known expiry.
 */
export async function setTokenExpiry(expiresIn: number): Promise<void> {
  const expiresAt = Date.now() + expiresIn * 1000;
  await SecureStore.setItemAsync(TOKEN_EXPIRY_KEY, String(expiresAt));
}

/**
 * Returns true if a stored expiry timestamp exists and has passed.
 * Returns false if no expiry is stored (e.g. staff 7-day tokens — let the
 * server reject them with a 401 when they eventually expire).
 */
export async function isTokenExpired(): Promise<boolean> {
  const expiry = await SecureStore.getItemAsync(TOKEN_EXPIRY_KEY);
  if (!expiry) return false;
  return Date.now() > parseInt(expiry, 10);
}

export async function clearTokenExpiry(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_EXPIRY_KEY);
}

// ── User ──────────────────────────────────────────────────────────────────────

export async function setUser(user: object): Promise<void> {
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

export async function getUser(): Promise<any | null> {
  const raw = await SecureStore.getItemAsync(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearUser(): Promise<void> {
  await SecureStore.deleteItemAsync(USER_KEY);
}

// ── Cached profile (for offline support) ─────────────────────────────────────

const PROFILE_CACHE_KEYS = {
  student: 'scorehub_profile_cache_student',
  staff: 'scorehub_profile_cache_staff',
} as const;

type ProfileRole = keyof typeof PROFILE_CACHE_KEYS;

export async function setCachedProfile(role: ProfileRole, data: object): Promise<void> {
  await SecureStore.setItemAsync(PROFILE_CACHE_KEYS[role], JSON.stringify(data));
}

export async function getCachedProfile(role: ProfileRole): Promise<any | null> {
  const raw = await SecureStore.getItemAsync(PROFILE_CACHE_KEYS[role]);
  return raw ? JSON.parse(raw) : null;
}

export async function clearCachedProfile(role: ProfileRole): Promise<void> {
  await SecureStore.deleteItemAsync(PROFILE_CACHE_KEYS[role]);
}

// ── Cached timetable ─────────────────────────────────────────────────────────

export async function setCachedTimetable(data: object): Promise<void> {
  await SecureStore.setItemAsync('scorehub_timetable_cache', JSON.stringify(data));
}

export async function getCachedTimetable(): Promise<any | null> {
  const raw = await SecureStore.getItemAsync('scorehub_timetable_cache');
  return raw ? JSON.parse(raw) : null;
}

export async function clearCachedTimetable(): Promise<void> {
  await SecureStore.deleteItemAsync('scorehub_timetable_cache');
}

// ── Cached results ───────────────────────────────────────────────────────────

export async function setCachedResults(term: string, data: object): Promise<void> {
  await SecureStore.setItemAsync(`scorehub_results_cache_${term}`, JSON.stringify(data));
}

export async function getCachedResults(term: string): Promise<any | null> {
  const raw = await SecureStore.getItemAsync(`scorehub_results_cache_${term}`);
  return raw ? JSON.parse(raw) : null;
}

export async function clearAllCachedResults(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync('scorehub_results_cache_Term 1'),
    SecureStore.deleteItemAsync('scorehub_results_cache_Term 2'),
    SecureStore.deleteItemAsync('scorehub_results_cache_Term 3'),
  ]);
}

// ── Full session clear (token + expiry + user + school + profile caches) ──────

export async function clearSession(): Promise<void> {
  await Promise.all([
    clearToken(),
    clearTokenExpiry(),
    clearUser(),
    clearSchoolName(),
    clearCachedProfile('student'),
    clearCachedProfile('staff'),
    clearCachedTimetable(),
    clearAllCachedResults(),
  ]);
}

// ── School ────────────────────────────────────────────────────────────────────

export async function setSchoolName(name: string): Promise<void> {
  await SecureStore.setItemAsync('scorehub_school_name', name);
}

export async function getSchoolName(): Promise<string | null> {
  return SecureStore.getItemAsync('scorehub_school_name');
}

export async function clearSchoolName(): Promise<void> {
  await SecureStore.deleteItemAsync('scorehub_school_name');
}

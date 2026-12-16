import { auth, authFetch } from '../lib/firebase';
import type {
  ChatMessage,
  ConditionAssessment,
  DiscoverTopic,
  InternalsSchematic,
  ObjectAnalysisResult,
  ScanRecord,
  UserPreferences,
} from '../types/scanner';

const LOCAL_HISTORY_KEY = 'reality_scanner_history_v1';
const LOCAL_PREFS_KEY = 'reality_scanner_prefs_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  autoSaveScans: true,
  enableVoiceInput: true,
  measurementUnit: 'metric',
  compressUploads: true,
};

export function loadLocalHistory(): ScanRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalHistory(scans: ScanRecord[]): void {
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(scans.filter((s) => !s.isDemo)));
  } catch (err) {
    console.warn('Could not persist history to localStorage:', err);
  }
}

export function loadLocalPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveLocalPreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage failures
  }
}

async function parseApiJson<T>(res: Response): Promise<T> {
  const payload = await res.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
  if (!res.ok || !payload.ok) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  return payload.data as T;
}

export async function checkApiHealth(): Promise<{ aiConfigured: boolean }> {
  const res = await fetch('/api/health');
  if (!res.ok) return { aiConfigured: false };
  const data = await res.json();
  return { aiConfigured: Boolean(data.aiConfigured) };
}

export async function analyzeImageApi(imageDataUrl: string): Promise<ObjectAnalysisResult> {
  const res = await fetch('/api/scan/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageDataUrl }),
  });
  return parseApiJson<ObjectAnalysisResult>(res);
}

export async function runConditionCheckApi(
  imageDataUrl: string,
  objectName?: string,
  focusNotes?: string,
): Promise<ConditionAssessment> {
  const res = await fetch('/api/scan/condition', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageDataUrl, objectName, focusNotes }),
  });
  return parseApiJson<ConditionAssessment>(res);
}

export async function fetchInternalsSchematicApi(
  objectName: string,
  category: string,
  subcategory?: string,
): Promise<InternalsSchematic> {
  const res = await fetch('/api/scan/internals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ objectName, category, subcategory }),
  });
  return parseApiJson<InternalsSchematic>(res);
}

export async function askObjectChatApi(params: {
  question: string;
  analysis: ObjectAnalysisResult;
  chatHistory: ChatMessage[];
  focusedComponentName?: string;
}): Promise<string> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseApiJson<{ reply: string }>(res);
  return data.reply;
}

export async function discoverAskApi(query: string): Promise<DiscoverTopic> {
  const res = await fetch('/api/discover/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  return parseApiJson<DiscoverTopic>(res);
}

export async function syncScansFromCloud(): Promise<ScanRecord[]> {
  if (!auth.currentUser) return [];
  const res = await authFetch('/api/history');
  const rows = await parseApiJson<Array<Record<string, unknown>>>(res);
  return rows.map((r) => ({
    id: String(r.clientId),
    objectName: String(r.objectName),
    category: String(r.category),
    subcategory: String(r.subcategory || ''),
    imageDataUrl: String(r.imageDataUrl),
    createdAt: String(r.createdAt || new Date().toISOString()),
    isFavorite: Boolean(r.isFavorite),
    analysis: r.analysisJson as ObjectAnalysisResult,
    condition: (r.conditionJson as ConditionAssessment | null) ?? undefined,
    internals: (r.internalsJson as InternalsSchematic | null) ?? undefined,
    chatHistory: Array.isArray(r.chatHistoryJson) ? (r.chatHistoryJson as ChatMessage[]) : [],
  }));
}

export async function saveScanToCloud(scan: ScanRecord): Promise<void> {
  if (!auth.currentUser || scan.isDemo) return;
  const res = await authFetch('/api/history', {
    method: 'POST',
    body: JSON.stringify(scan),
  });
  await parseApiJson(res);
}

export async function deleteScanFromCloud(clientId: string): Promise<void> {
  if (!auth.currentUser) return;
  const res = await authFetch(`/api/history/${encodeURIComponent(clientId)}`, {
    method: 'DELETE',
  });
  await parseApiJson(res);
}

export async function savePreferencesToCloud(prefs: UserPreferences): Promise<void> {
  if (!auth.currentUser) return;
  const res = await authFetch('/api/profile/preferences', {
    method: 'PUT',
    body: JSON.stringify({ preferences: prefs }),
  });
  await parseApiJson(res);
}

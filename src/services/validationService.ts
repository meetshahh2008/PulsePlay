import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AnalyticsEventType,
  FeedbackSubmission,
  WaitlistSubmission,
} from '../types/pulseplay';

const SESSION_KEY = 'pulseplay_session_id';
const EXCLUDE_ANALYTICS_KEY = 'pulseplay_exclude_analytics';
const LAST_EVENT_TIMES = new Map<string, number>();

function makeSafeId(prefix = 'pp'): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${randomPart}`.slice(0, 60);
}

export function getSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{6,64}$/.test(existing)) {
      return existing;
    }
    const created = makeSafeId('ses');
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return makeSafeId('ses');
  }
}

export function getReferrerLabel(): string {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const utmSource = urlParams.get('utm_source') || urlParams.get('ref');
    if (utmSource) {
      return utmSource.trim().slice(0, 80);
    }
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, '');
      return host.slice(0, 120);
    }
    return 'direct';
  } catch {
    return 'direct';
  }
}

export function isAnalyticsExcluded(): boolean {
  try {
    return window.localStorage.getItem(EXCLUDE_ANALYTICS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAnalyticsExcluded(excluded: boolean): void {
  try {
    if (excluded) {
      window.localStorage.setItem(EXCLUDE_ANALYTICS_KEY, 'true');
    } else {
      window.localStorage.removeItem(EXCLUDE_ANALYTICS_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function truncate(val: string | undefined, maxLen: number): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function logAnalyticsEvent(
  eventType: AnalyticsEventType,
  meta?: {
    zone?: string;
    detail?: string;
    engagementSeconds?: number;
    throttleMs?: number;
  }
): Promise<void> {
  if (isAnalyticsExcluded()) return;

  const throttleMs = meta?.throttleMs ?? (eventType === 'manual_interaction' ? 3500 : 1200);
  const now = Date.now();
  const prev = LAST_EVENT_TIMES.get(eventType) ?? 0;
  if (now - prev < throttleMs) return;
  LAST_EVENT_TIMES.set(eventType, now);

  const eventId = makeSafeId('evt');
  const payload: Record<string, unknown> = {
    sessionId: getSessionId(),
    eventType,
    referrer: getReferrerLabel(),
    createdAt: serverTimestamp(),
  };

  const zone = truncate(meta?.zone, 32);
  const detail = truncate(meta?.detail, 160);
  if (zone) payload.zone = zone;
  if (detail) payload.detail = detail;
  if (typeof meta?.engagementSeconds === 'number' && Number.isFinite(meta.engagementSeconds)) {
    payload.engagementSeconds = Math.max(0, Math.min(86400, Math.round(meta.engagementSeconds)));
  }

  try {
    await setDoc(doc(db, 'analyticsEvents', eventId), payload);
  } catch (error) {
    // Analytics must never interrupt the user's audio or demo experience
    console.warn('Analytics event skipped:', error instanceof Error ? error.message : String(error));
  }
}

export async function submitFeedback(input: FeedbackSubmission): Promise<string> {
  const feedbackId = makeSafeId('fb');
  const payload: Record<string, unknown> = {
    sessionId: input.sessionId.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64) || getSessionId(),
    source: input.source,
    closingSentiment: input.closingSentiment,
    referrer: truncate(input.referrer ?? getReferrerLabel(), 160) ?? 'direct',
    createdAt: serverTimestamp(),
  };

  const optionalFields: Array<[keyof FeedbackSubmission, number]> = [
    ['sentimentReason', 1000],
    ['exerciseFrequency', 64],
    ['listensToMusic', 64],
    ['manualSongChanges', 64],
    ['currentSatisfaction', 64],
    ['musicPlatform', 64],
    ['ownsWearable', 32],
    ['wearableBrand', 64],
    ['usefulnessRating', 64],
    ['wouldUseInWorkouts', 64],
    ['objections', 1000],
    ['suggestions', 1000],
  ];

  for (const [key, maxLen] of optionalFields) {
    const cleaned = truncate(input[key], maxLen);
    if (cleaned) {
      payload[key] = cleaned;
    }
  }

  try {
    await setDoc(doc(db, 'feedback', feedbackId), payload);
    return feedbackId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `feedback/${feedbackId}`);
  }
}

export async function submitWaitlist(
  input: WaitlistSubmission
): Promise<{ status: 'registered' | 'duplicate' }> {
  const normalizedEmail = input.email.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!input.contactConsent) {
    throw new Error('Please confirm contact consent before joining the waitlist.');
  }

  const emailHash = await sha256Hex(normalizedEmail);
  const payload: Record<string, unknown> = {
    email: normalizedEmail,
    musicPlatform: truncate(input.musicPlatform, 64) ?? 'Not specified',
    betaTesterInterest: Boolean(input.betaTesterInterest),
    contactConsent: true,
    referrer: truncate(input.referrer ?? getReferrerLabel(), 160) ?? 'direct',
    createdAt: serverTimestamp(),
  };

  const wearable = truncate(input.wearableBrand, 64);
  if (wearable) {
    payload.wearableBrand = wearable;
  }

  try {
    await setDoc(doc(db, 'waitlist', emailHash), payload);
    return { status: 'registered' };
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    // Our security rule denies overwriting an existing emailHash document
    if (message.includes('permission') || message.includes('already exists')) {
      return { status: 'duplicate' };
    }
    handleFirestoreError(error, OperationType.CREATE, `waitlist/${emailHash}`);
  }
}

export async function submitRemovalRequest(email: string, note?: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const requestId = makeSafeId('rem');
  const payload: Record<string, unknown> = {
    email: normalizedEmail,
    createdAt: serverTimestamp(),
  };
  const cleanNote = truncate(note, 500);
  if (cleanNote) {
    payload.note = cleanNote;
  }

  try {
    await setDoc(doc(db, 'removalRequests', requestId), payload);
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `removalRequests/${requestId}`);
  }
}

export interface StoredFeedback extends FeedbackSubmission {
  id: string;
  createdAtMs: number;
}

export interface StoredWaitlist extends WaitlistSubmission {
  id: string;
  createdAtMs: number;
}

export interface StoredRemovalRequest {
  id: string;
  email: string;
  note?: string;
  createdAtMs: number;
}

export interface StoredAnalyticsEvent {
  id: string;
  sessionId: string;
  eventType: AnalyticsEventType;
  referrer?: string;
  zone?: string;
  detail?: string;
  engagementSeconds?: number;
  createdAtMs: number;
}

function toMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'seconds' in value) {
    return Number((value as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

export async function fetchAdminDashboardData(): Promise<{
  feedback: StoredFeedback[];
  waitlist: StoredWaitlist[];
  removalRequests: StoredRemovalRequest[];
  events: StoredAnalyticsEvent[];
}> {
  const fetchCollection = async (name: string, maxDocs: number) => {
    try {
      const q = query(collection(db, name), orderBy('createdAt', 'desc'), limit(maxDocs));
      return await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, name);
    }
  };

  const [fbSnap, wlSnap, rrSnap, evSnap] = await Promise.all([
    fetchCollection('feedback', 500),
    fetchCollection('waitlist', 500),
    fetchCollection('removalRequests', 200),
    fetchCollection('analyticsEvents', 1500),
  ]);

  const feedback: StoredFeedback[] = fbSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      sessionId: String(data.sessionId ?? ''),
      source: (data.source ?? 'closing_manual') as FeedbackSubmission['source'],
      closingSentiment: (data.closingSentiment ?? 'maybe') as FeedbackSubmission['closingSentiment'],
      sentimentReason: data.sentimentReason ? String(data.sentimentReason) : undefined,
      exerciseFrequency: data.exerciseFrequency ? String(data.exerciseFrequency) : undefined,
      listensToMusic: data.listensToMusic ? String(data.listensToMusic) : undefined,
      manualSongChanges: data.manualSongChanges ? String(data.manualSongChanges) : undefined,
      currentSatisfaction: data.currentSatisfaction ? String(data.currentSatisfaction) : undefined,
      musicPlatform: data.musicPlatform ? String(data.musicPlatform) : undefined,
      ownsWearable: data.ownsWearable ? String(data.ownsWearable) : undefined,
      wearableBrand: data.wearableBrand ? String(data.wearableBrand) : undefined,
      usefulnessRating: data.usefulnessRating ? String(data.usefulnessRating) : undefined,
      wouldUseInWorkouts: data.wouldUseInWorkouts ? String(data.wouldUseInWorkouts) : undefined,
      objections: data.objections ? String(data.objections) : undefined,
      suggestions: data.suggestions ? String(data.suggestions) : undefined,
      referrer: data.referrer ? String(data.referrer) : undefined,
      createdAtMs: toMs(data.createdAt),
    };
  });

  const waitlist: StoredWaitlist[] = wlSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      email: String(data.email ?? ''),
      musicPlatform: String(data.musicPlatform ?? ''),
      wearableBrand: data.wearableBrand ? String(data.wearableBrand) : undefined,
      betaTesterInterest: Boolean(data.betaTesterInterest),
      contactConsent: Boolean(data.contactConsent),
      referrer: data.referrer ? String(data.referrer) : undefined,
      createdAtMs: toMs(data.createdAt),
    };
  });

  const removalRequests: StoredRemovalRequest[] = rrSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      email: String(data.email ?? ''),
      note: data.note ? String(data.note) : undefined,
      createdAtMs: toMs(data.createdAt),
    };
  });

  const events: StoredAnalyticsEvent[] = evSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      sessionId: String(data.sessionId ?? ''),
      eventType: String(data.eventType ?? 'page_view') as AnalyticsEventType,
      referrer: data.referrer ? String(data.referrer) : undefined,
      zone: data.zone ? String(data.zone) : undefined,
      detail: data.detail ? String(data.detail) : undefined,
      engagementSeconds:
        typeof data.engagementSeconds === 'number' ? data.engagementSeconds : undefined,
      createdAtMs: toMs(data.createdAt),
    };
  });

  return { feedback, waitlist, removalRequests, events };
}

export async function deleteAdminRecord(
  collectionName: 'feedback' | 'waitlist' | 'removalRequests',
  id: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Guard against spreadsheet formula injection
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

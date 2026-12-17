/** Account sync in the browser. Without an account nothing changes: settings, history and tests stay in
 *  localStorage. With an account:
 *  - the settings live in the profile (server wins on sign-in; every local save is pushed),
 *  - the local history and tests are uploaded once (idempotent, in small batches),
 *  - every finished workout is queued (`ruderspiel.pending`) and uploaded when possible,
 *  - during a workout a snapshot is written locally every minute (`ruderspiel.current`) and sent as a checkpoint,
 *  - the ghost boat comes from the personal bests in the database. */
import { store } from '../store';
import { i18n } from '../i18n';
import { bestRun, history, localRunId, saveRun, setHistory, setTests, tests, type HistoryRun, type StoredTest } from '../training/history';
import { migrateSettings, saveSettings, settings, settingsHooks, type Settings } from '../training/settings';
import { applyProfileToSettings } from './profileSettings';
import { IMPORT_BATCH } from './schemas';
import { validRunPayload } from './historyStats';
import { testClientId } from './workoutRow';
import type { BestData, ProfileData } from '../server/store';

export interface AccountUser { id: string; name: string; email: string }
export interface AccountState {
  /** undefined while the session is loading */
  user: AccountUser | null | undefined;
  profile: ProfileData | null;
  /** profile loaded and first sync done (or signed out) */
  ready: boolean;
  /** local history upload: done/total workouts */
  upload: { done: number; total: number } | null;
  /** bumped when the settings were replaced by the profile's */
  settingsRev: number;
}

let state: AccountState = { user: undefined, profile: null, ready: false, upload: null, settingsRev: 0 };
const listeners = new Set<() => void>();
export const account = {
  get: () => state,
  set(v: Partial<AccountState>) { state = { ...state, ...v }; listeners.forEach((l) => l()); },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

/** Set by the runtime (session.ts): apply voice/language after the settings were replaced. */
export const accountHooks = { onSettingsApplied: () => {} };

// ---------- API ----------

export async function api<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<{ ok: boolean; status: number; data: T | null }> {
  const { json, ...rest } = init ?? {};
  try {
    const r = await fetch(path, {
      cache: 'no-store',
      ...rest,
      headers: json !== undefined ? { 'content-type': 'application/json', ...rest.headers } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
    const data = r.status === 204 ? null : ((await r.json().catch(() => null)) as T | null);
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

export async function saveProfile(patch: Record<string, unknown>): Promise<boolean> {
  const r = await api<{ profile: ProfileData }>('/api/profile', { method: 'PUT', json: patch });
  if (r.ok && r.data) account.set({ profile: r.data.profile });
  return r.ok;
}

// ---------- settings ----------

let applying = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;

function pushSettingsSoon() {
  if (applying || !state.user || !state.profile) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushTimer = null; void saveProfile({ settings: { ...settings } }); }, 800);
}
settingsHooks.onSave = pushSettingsSoon;

function applyRemoteSettings(remote: Record<string, unknown>) {
  applying = true;
  try {
    Object.assign(settings, migrateSettings(remote as Partial<Settings> & Record<string, unknown>));
    store.set('settings', settings);
    accountHooks.onSettingsApplied();
    if (settings.lang) void i18n.set(settings.lang);
  } finally { applying = false; }
  account.set({ settingsRev: state.settingsRev + 1 });
}

// ---------- ghost boat ----------

const bests = new Map<string, HistoryRun>();
let bestsLoaded = false;

/** Best run for the ghost boat: from the database when signed in (and loaded), else from localStorage. */
export function bestFor(key: string): HistoryRun | null {
  if (state.user && bestsLoaded) return bests.get(key) ?? null;
  return bestRun(key);
}

async function loadBests() {
  const r = await api<{ bests: BestData[] }>('/api/bests');
  if (!r.ok || !r.data) return;
  bests.clear();
  for (const b of r.data.bests) {
    bests.set(b.key, { id: b.workoutId, date: b.achievedAt, key: b.key, label: '', complete: true, secs: b.durationS, dist: b.distanceM,
      avgP: 0, score: 0, quality: null, inZone: 0, strokes: 0, kcal: 0, track: b.track });
  }
  bestsLoaded = true;
}

// ---------- upload queue ----------

interface Pending { runs: string[]; tests: string[] }
const pending = (): Pending => ({ runs: [], tests: [], ...store.get<Partial<Pending>>('pending', {}) });
const MAX_PENDING = 200;
function addPending(kind: keyof Pending, id: string) {
  const p = pending();
  if (!p[kind].includes(id)) p[kind] = [...p[kind], id].slice(-MAX_PENDING);
  store.set('pending', p);
}
function dropPending(kind: keyof Pending, ids: string[]) {
  const p = pending();
  p[kind] = p[kind].filter((x) => !ids.includes(x));
  store.set('pending', p);
}
/** Keep the item queued on network/server errors and when signed out; drop it on other client errors. */
const keep = (status: number) => status === 0 || status === 401 || status >= 500;

let flushing: Promise<void> | null = null;
/** Upload everything queued. Safe to call often. */
export function flushPending(): Promise<void> {
  if (!state.user) return Promise.resolve();
  flushing ??= (async () => {
    try {
      const p = pending();
      const runs = history();
      for (const id of p.runs) {
        const run = runs.find((r) => localRunId(r) === id);
        const payload = run && validRunPayload(run);
        if (!payload) { dropPending('runs', [id]); continue; }
        const r = await api(`/api/workouts/${encodeURIComponent(id)}/finish`, { method: 'POST', json: payload });
        if (r.ok || !keep(r.status)) dropPending('runs', [id]);
      }
      const ts = tests();
      for (const id of p.tests) {
        const t = ts.find((x) => testClientId(x) === id);
        if (!t) { dropPending('tests', [id]); continue; }
        const r = await api('/api/tests', { method: 'POST', json: t });
        if (r.ok || !keep(r.status)) dropPending('tests', [id]);
      }
      await loadBests();
    } finally { flushing = null; }
  })();
  return flushing;
}

if (typeof window !== 'undefined') window.addEventListener('online', () => { void flushPending(); });

// ---------- first sign-in: upload the local history once ----------

/** Upload local runs and tests in batches. Returns false if a batch failed (it is retried on the next sign-in). */
export async function uploadLocal(runs: HistoryRun[], ts: StoredTest[], send: (body: { workouts: unknown[]; tests: unknown[] }) => Promise<boolean>,
  progress: (done: number, total: number) => void = () => {}): Promise<boolean> {
  const payloads = runs.map(validRunPayload).filter((x) => x != null);
  let ok = true;
  progress(0, payloads.length);
  if (!payloads.length && ts.length) ok = await send({ workouts: [], tests: ts });
  for (let i = 0; i < payloads.length; i += IMPORT_BATCH) {
    const batch = payloads.slice(i, i + IMPORT_BATCH);
    if (!(await send({ workouts: batch, tests: i === 0 ? ts : [] }))) ok = false;
    progress(Math.min(payloads.length, i + IMPORT_BATCH), payloads.length);
  }
  return ok;
}

async function importLocalOnce(userId: string) {
  // the device's local history goes to the first account that signs in here
  if (store.get<string | null>('importedBy', null)) return;
  const runs = history(), ts = tests();
  if (runs.length || ts.length) {
    const ok = await uploadLocal(runs, ts, async (body) => (await api('/api/import', { method: 'POST', json: body })).ok,
      (done, total) => account.set({ upload: { done, total } }));
    account.set({ upload: null });
    if (!ok) return;
    dropPending('runs', runs.map(localRunId));
    dropPending('tests', ts.map(testClientId));
  }
  store.set('importedBy', userId);
}

// ---------- session ----------

let sessionSeq = 0;
/** Called whenever the auth session is known (signed in or out). */
export async function onSession(user: AccountUser | null) {
  if (state.user !== undefined && (user?.id ?? null) === (state.user?.id ?? null)) return;
  const seq = ++sessionSeq;
  bests.clear(); bestsLoaded = false;
  account.set({ user, profile: null, ready: !user });
  if (!user) return;
  const r = await api<{ profile: ProfileData | null }>('/api/profile');
  if (seq !== sessionSeq) return;
  const profile = r.data?.profile ?? null;
  account.set({ profile });
  if (profile?.settings) applyRemoteSettings(profile.settings);
  else if (profile) await saveProfile({ settings: { ...settings } });
  // the resting heart rate came later than the synced settings: copy it from the profile (heart-rate zones)
  if (profile && applyProfileToSettings({ restingHr: profile.restingHr ?? null }, settings)) saveSettings();
  account.set({ ready: true });
  await importLocalOnce(user.id);
  await flushPending();
}

// ---------- live workout ----------

interface Live { id: string; startedAt: string; timer: ReturnType<typeof setInterval>; sent: boolean; snapshot: () => HistoryRun | null }
let live: Live | null = null;
const CHECKPOINT_MS = 60_000;

/** Workout started: returns the run's id and start time (stored with the run). */
export function workoutStarted(snapshot: () => HistoryRun | null): Pick<HistoryRun, 'id' | 'startedAt'> {
  if (live) clearInterval(live.timer);
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `run-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  live = { id, startedAt: new Date().toISOString(), sent: false, snapshot, timer: setInterval(() => void checkpoint(), CHECKPOINT_MS) };
  return { id, startedAt: live.startedAt };
}

export const liveMeta = (): Pick<HistoryRun, 'id' | 'startedAt'> => (live ? { id: live.id, startedAt: live.startedAt } : {});

async function checkpoint() {
  const l = live;
  const snap = l?.snapshot();
  if (!l || !snap || snap.secs < 20) return;
  const run = { ...snap, id: l.id, startedAt: l.startedAt, complete: false };
  store.set('current', run);
  if (!state.user) return;
  const payload = validRunPayload(run);
  if (!payload) return;
  const r = await api(`/api/workouts/${encodeURIComponent(l.id)}`, { method: 'PATCH', json: payload });
  if (r.ok) l.sent = true;
}

/** Workout ended. `run` is the run saved locally (null if too short), `test` the saved step test. */
export function workoutFinished(run: HistoryRun | null, test: StoredTest | null) {
  const l = live;
  live = null;
  if (l) clearInterval(l.timer);
  store.remove('current');
  if (run) addPending('runs', localRunId(run));
  if (test) addPending('tests', testClientId(test));
  if (!run && l?.sent && state.user) void api(`/api/workouts/${encodeURIComponent(l.id)}`, { method: 'DELETE' });
  void flushPending();
}

/** After a crash or a closed tab during a workout: keep the last snapshot as a stopped run. */
export function recoverInterrupted() {
  const cur = store.get<HistoryRun | null>('current', null);
  if (!cur) return;
  store.remove('current');
  if (cur.secs <= 30 || history().some((r) => localRunId(r) === localRunId(cur))) return;
  saveRun({ ...cur, complete: false });
  addPending('runs', localRunId(cur));
}

/** Remove a run from the upload queue (deleted on the history page). */
export function forgetLocal(id: string) {
  dropPending('runs', [id]);
}

/** Delete workouts or fitness tests: in the account (when signed in) and always in this browser, so they do not come
 *  back on the start page, as the ghost boat or with the next upload. Returns the ids that could not be deleted. */
export async function deleteItems(kind: 'runs' | 'tests', ids: string[], del: (id: string) => Promise<{ ok: boolean; status: number }> = (id) =>
  api(`/api/${kind === 'runs' ? 'workouts' : 'tests'}/${encodeURIComponent(id)}`, { method: 'DELETE' })): Promise<string[]> {
  const failed: string[] = [];
  if (state.user) {
    for (const id of ids) {
      const r = await del(id);
      if (!r.ok && r.status !== 404) failed.push(id);
    }
  }
  const gone = new Set(ids.filter((id) => !failed.includes(id)));
  if (kind === 'runs') setHistory(history().filter((r) => !gone.has(localRunId(r))));
  else setTests(tests().filter((t) => !gone.has(testClientId(t))));
  dropPending(kind, [...gone]);
  if (state.user && kind === 'runs' && gone.size) await loadBests(); // the personal best (ghost boat) may have changed
  return failed;
}

/** After the account was deleted: the local history may be uploaded again by the next account. */
export function accountDeleted() {
  store.remove('importedBy');
  void onSession(null);
}

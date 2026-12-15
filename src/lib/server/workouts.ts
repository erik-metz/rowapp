/** Workout logic of the API on top of an `AppStore`: checkpoints, finishing, personal bests and the
 *  idempotent import of the browser's local history. */
import { pickBest } from '@/lib/training/best';
import type { ImportPayload, WorkoutPayload } from '@/lib/account/schemas';
import { testRow, workoutWrite, type WorkoutRow } from '@/lib/account/workoutRow';
import type { AppStore } from './store';

const candidate = (w: WorkoutRow) => ({ key: w.key, complete: w.complete, secs: w.durationS, dist: w.distanceM, trackPoints: w.trackPoints });

/** Recompute the personal best for one plan key from the user's finished workouts. */
export async function updateBest(store: AppStore, userId: string, key: string): Promise<void> {
  const runs = await store.workoutsByKey(userId, key);
  await store.setBest(userId, key, pickBest(key, runs, candidate));
}

/** Checkpoint (`finish` = false) or final upload. A late checkpoint never overwrites a finished workout. */
export async function saveWorkout(store: AppStore, userId: string, p: WorkoutPayload, finish: boolean): Promise<WorkoutRow> {
  const existing = await store.findWorkout(userId, p.id);
  if (existing?.status === 'finished' && !finish) return existing;
  const saved = await store.writeWorkout(userId, workoutWrite(p, finish));
  if (finish || existing?.status === 'finished') await updateBest(store, userId, saved.key);
  return saved;
}

export interface ImportResult { workouts: { created: number; skipped: number }; tests: { created: number; skipped: number } }

/** Upload of local workouts and tests. Rows that already exist (same client id) are skipped, so the browser can
 *  safely send the same batch again. */
export async function importLocal(store: AppStore, userId: string, data: ImportPayload): Promise<ImportResult> {
  const res: ImportResult = { workouts: { created: 0, skipped: 0 }, tests: { created: 0, skipped: 0 } };
  const keys = new Set<string>();
  for (const w of data.workouts) {
    const existing = await store.findWorkout(userId, w.id);
    if (existing?.status === 'finished') { res.workouts.skipped++; continue; }
    const saved = await store.writeWorkout(userId, workoutWrite(w, true));
    keys.add(saved.key);
    res.workouts.created++;
  }
  for (const key of keys) await updateBest(store, userId, key);

  const rows = data.tests.map(testRow);
  const have = await store.existingTestIds(userId, rows.map((r) => r.clientId));
  for (const r of rows) {
    if (have.has(r.clientId)) { res.tests.skipped++; continue; }
    have.add(r.clientId);
    await store.createTest(userId, r);
    res.tests.created++;
  }
  return res;
}

/** Delete one workout and repair the personal best if it was the best run. */
export async function deleteWorkout(store: AppStore, userId: string, clientId: string): Promise<boolean> {
  const w = await store.findWorkout(userId, clientId);
  if (!w) return false;
  await store.deleteWorkout(userId, clientId);
  await updateBest(store, userId, w.key);
  return true;
}

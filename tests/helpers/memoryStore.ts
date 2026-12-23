/** In-memory AppStore for API tests (same per-user scoping as the Prisma store). */
import type { AppStore, BestData, ProfileData } from "@/lib/server/store";
import { toSummary, type TestRow, type WorkoutRow, type WorkoutWrite } from "@/lib/account/workoutRow";

export function memoryStore() {
  const profiles = new Map<string, ProfileData>();
  const workouts = new Map<string, WorkoutWrite>(); // key: userId|clientId
  const tests = new Map<string, TestRow>();
  const bests = new Map<string, { key: string; clientId: string; durationS: number; distanceM: number; achievedAt: string }>();
  const k = (u: string, id: string) => `${u}|${id}`;
  const diagnostics = new Map<string, Record<string, unknown>>();
  const deletedUsers: string[] = [];
  const mine = (u: string) => [...workouts.entries()].filter(([key]) => key.startsWith(u + "|")).map(([, w]) => w.row);
  const byStartDesc = (a: WorkoutRow, b: WorkoutRow) => b.startedAt.getTime() - a.startedAt.getTime();

  const store: AppStore = {
    async getProfile(u) { return profiles.get(u) ?? null; },
    async saveProfile(u, patch) {
      const cur: ProfileData = profiles.get(u) ?? { name: "", birthYear: null, weightKg: null, heightCm: null, restingHr: null, maxHr: null,
        experience: null, device: null, settings: null, onboarded: false, updatedAt: "" };
      const next = { ...cur, ...patch, updatedAt: new Date().toISOString() } as ProfileData;
      profiles.set(u, next);
      return next;
    },
    async findWorkout(u, id) { return workouts.get(k(u, id))?.row ?? null; },
    async writeWorkout(u, w) { workouts.set(k(u, w.row.clientId), structuredClone(w)); return w.row; },
    async listWorkouts(u, limit) { return mine(u).sort(byStartDesc).slice(0, limit); },
    async workoutDetail(u, id) {
      const w = workouts.get(k(u, id));
      if (!w) return null;
      return { ...toSummary(w.row), track: w.series.t.map((t, i) => [t, w.series.dist[i]] as [number, number]), hr: w.series.hr,
        strokeData: w.strokeRows, drills: w.row.drills, segments: w.row.segments };
    },
    async deleteWorkout(u, id) { return workouts.delete(k(u, id)); },
    async workoutsByKey(u, key) { return mine(u).filter((w) => w.key === key && w.status === "finished").sort(byStartDesc); },
    async setBest(u, key, w) {
      if (!w) bests.delete(k(u, key));
      else bests.set(k(u, key), { key, clientId: w.clientId, durationS: w.durationS, distanceM: w.distanceM, achievedAt: (w.endedAt ?? w.startedAt).toISOString() });
    },
    async listBests(u): Promise<BestData[]> {
      return [...bests.entries()].filter(([key]) => key.startsWith(u + "|")).map(([, b]) => {
        const w = workouts.get(k(u, b.clientId))!;
        return { key: b.key, workoutId: b.clientId, durationS: b.durationS, distanceM: b.distanceM, achievedAt: b.achievedAt,
          track: w.series.t.map((t, i) => [t, w.series.dist[i]] as [number, number]) };
      });
    },
    async existingTestIds(u, ids) { return new Set(ids.filter((id) => tests.has(k(u, id)))); },
    async createTest(u, t) { if (!tests.has(k(u, t.clientId))) tests.set(k(u, t.clientId), t); },
    async deleteTest(u, id) { return tests.delete(k(u, id)); },
    async listTests(u) { return [...tests.entries()].filter(([key]) => key.startsWith(u + "|")).map(([, t]) => t).sort((a, b) => b.date.getTime() - a.date.getTime()); },
    async saveDiagnostic(u, id, data) { diagnostics.set(k(u, id), data); },
    async listDiagnostics(u) { return [...diagnostics.entries()].filter(([key]) => key.startsWith(u + "|")).map(([key, data]) => ({ id: key.slice(u.length + 1), at: "2026-12-23T00:00:00.000Z", data })); },
    async deleteUserData(u) {
      for (const m of [workouts, tests, bests, profiles, diagnostics] as Map<string, unknown>[]) for (const key of [...m.keys()]) if (key === u || key.startsWith(u + "|")) m.delete(key);
    },
    async deleteAuthUser(u) { deletedUsers.push(u); return true; },
  };
  return { store, deletedUsers, counts: () => ({ workouts: workouts.size, tests: tests.size, bests: bests.size, profiles: profiles.size }) };
}

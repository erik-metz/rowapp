import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { Workout as DbWorkout, Profile as DbProfile, FitnessTest as DbTest } from "@/generated/prisma/client";
import type { TestRow, WorkoutDetail, WorkoutRow } from "@/lib/account/workoutRow";
import { toSummary } from "@/lib/account/workoutRow";
import type { AppStore, ProfileData } from "./store";

const json = (v: unknown) => (v == null ? Prisma.DbNull : (v as Prisma.InputJsonValue));
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

const toRow = (w: DbWorkout): WorkoutRow => ({
  clientId: w.clientId, status: w.status === "finished" ? "finished" : "active", startedAt: w.startedAt, endedAt: w.endedAt,
  key: w.key, mode: w.mode, amount: w.amount, intensity: w.intensity, label: w.label, complete: w.complete, refPower: w.refPower,
  durationS: w.durationS, distanceM: w.distanceM, strokes: w.strokes, avgWatts: w.avgWatts, maxWatts: w.maxWatts, avgSpm: w.avgSpm,
  kcal: w.kcal, avgHr: w.avgHr, maxHr: w.maxHr, quality: w.quality, points: w.points, inZone: w.inZone, trackPoints: w.trackPoints,
  technique: w.technique, drills: Array.isArray(w.drills) ? w.drills : null, plan: w.plan, segments: w.segments, source: w.source,
  raw: obj(w.raw) ?? {},
});

const toProfile = (p: DbProfile): ProfileData => ({
  name: p.name, birthYear: p.birthYear, weightKg: p.weightKg, heightCm: p.heightCm, restingHr: p.restingHr, maxHr: p.maxHr,
  experience: p.experience, device: obj(p.device), settings: obj(p.settings), onboarded: p.onboarded, updatedAt: p.updatedAt.toISOString(),
});

const toTest = (t: DbTest): TestRow => ({
  clientId: t.clientId, date: t.date, map: t.map, ftp: t.ftp, ref: t.ref, steps: t.steps, peak: t.peak, maxSpm: t.maxSpm,
  maxHr: t.maxHr, thresholdHr: t.thresholdHr, raw: obj(t.raw) ?? {},
});

/** Settings fields that also get their own column. */
function settingsColumns(s: Record<string, unknown> | null | undefined) {
  if (s === undefined) return {};
  const ref = typeof s?.ref === "number" ? Math.round(s.ref) : null;
  return { refPower: ref, coachStyle: typeof s?.coachStyle === "string" ? s.coachStyle : null, lang: typeof s?.lang === "string" ? s.lang : null };
}

export function prismaStore(db: PrismaClient): AppStore {
  return {
    async getProfile(userId) {
      const p = await db.profile.findUnique({ where: { userId } });
      return p ? toProfile(p) : null;
    },
    async saveProfile(userId, patch) {
      const { device, settings, ...rest } = patch;
      const data = {
        ...rest,
        ...(device !== undefined ? { device: json(device) } : {}),
        ...(settings !== undefined ? { settings: json(settings) } : {}),
        ...settingsColumns(settings),
      };
      const p = await db.profile.upsert({
        where: { userId },
        update: data,
        create: { userId, name: patch.name ?? "", ...data },
      });
      return toProfile(p);
    },

    async findWorkout(userId, clientId) {
      const w = await db.workout.findUnique({ where: { userId_clientId: { userId, clientId } } });
      return w ? toRow(w) : null;
    },
    async writeWorkout(userId, { row, series, strokeRows }) {
      const data = {
        ...row,
        drills: json(row.drills), plan: json(row.plan), segments: json(row.segments), raw: json(row.raw),
      };
      const w = await db.$transaction(async (tx) => {
        const saved = await tx.workout.upsert({
          where: { userId_clientId: { userId, clientId: row.clientId } },
          update: data,
          create: { userId, ...data },
        });
        await tx.workoutSeries.upsert({
          where: { workoutId: saved.id },
          update: series,
          create: { workoutId: saved.id, ...series },
        });
        const strokes = { count: strokeRows.length, rows: strokeRows as Prisma.InputJsonValue };
        await tx.workoutStrokes.upsert({ where: { workoutId: saved.id }, update: strokes, create: { workoutId: saved.id, ...strokes } });
        return saved;
      });
      return toRow(w);
    },
    async listWorkouts(userId, limit) {
      const ws = await db.workout.findMany({ where: { userId }, orderBy: { startedAt: "desc" }, take: limit });
      return ws.map(toRow);
    },
    async workoutDetail(userId, clientId) {
      const w = await db.workout.findUnique({
        where: { userId_clientId: { userId, clientId } },
        include: { series: true, strokeData: true },
      });
      if (!w) return null;
      const r = toRow(w);
      const s = w.series;
      const detail: WorkoutDetail = {
        ...toSummary(r),
        track: s ? s.t.map((t, i) => [t, s.dist[i] ?? 0] as [number, number]) : [],
        hr: s?.hr ?? [],
        strokeData: Array.isArray(w.strokeData?.rows) ? (w.strokeData.rows as unknown[][]) : [],
        drills: r.drills,
        segments: r.segments,
      };
      return detail;
    },
    async deleteWorkout(userId, clientId) {
      const { count } = await db.workout.deleteMany({ where: { userId, clientId } });
      return count > 0;
    },
    async workoutsByKey(userId, key) {
      const ws = await db.workout.findMany({ where: { userId, key, status: "finished" }, orderBy: { startedAt: "desc" } });
      return ws.map(toRow);
    },
    async setBest(userId, key, w) {
      if (!w) { await db.personalBest.deleteMany({ where: { userId, key } }); return; }
      const saved = await db.workout.findUnique({ where: { userId_clientId: { userId, clientId: w.clientId } }, select: { id: true } });
      if (!saved) return;
      const data = { workoutId: saved.id, durationS: w.durationS, distanceM: w.distanceM, achievedAt: w.endedAt ?? w.startedAt };
      await db.personalBest.upsert({ where: { userId_key: { userId, key } }, update: data, create: { userId, key, ...data } });
    },
    async listBests(userId) {
      const bests = await db.personalBest.findMany({ where: { userId } });
      if (!bests.length) return [];
      const series = await db.workoutSeries.findMany({
        where: { workoutId: { in: bests.map((b) => b.workoutId) }, workout: { userId } },
        include: { workout: { select: { clientId: true } } },
      });
      const byId = new Map(series.map((s) => [s.workoutId, s]));
      return bests.flatMap((b) => {
        const s = byId.get(b.workoutId);
        if (!s) return [];
        return [{
          key: b.key, workoutId: s.workout.clientId, durationS: b.durationS, distanceM: b.distanceM, achievedAt: b.achievedAt.toISOString(),
          track: s.t.map((t, i) => [t, s.dist[i] ?? 0] as [number, number]),
        }];
      });
    },

    async existingTestIds(userId, clientIds) {
      if (!clientIds.length) return new Set();
      const ts = await db.fitnessTest.findMany({ where: { userId, clientId: { in: clientIds } }, select: { clientId: true } });
      return new Set(ts.map((t) => t.clientId));
    },
    async createTest(userId, t) {
      await db.fitnessTest.upsert({
        where: { userId_clientId: { userId, clientId: t.clientId } },
        update: {},
        create: { userId, ...t, raw: json(t.raw) },
      });
    },
    async listTests(userId) {
      const ts = await db.fitnessTest.findMany({ where: { userId }, orderBy: { date: "desc" } });
      return ts.map(toTest);
    },

    async deleteTest(userId, clientId) {
      const { count } = await db.fitnessTest.deleteMany({ where: { userId, clientId } });
      return count > 0;
    },

    async saveDiagnostic(userId, clientId, data) {
      const d = data as Prisma.InputJsonValue;
      await db.diagnostic.upsert({ where: { userId_clientId: { userId, clientId } }, update: { data: d }, create: { userId, clientId, data: d } });
    },
    async listDiagnostics(userId) {
      const ds = await db.diagnostic.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
      return ds.map((x) => ({ id: x.clientId, at: x.createdAt.toISOString(), data: x.data }));
    },

    async deleteUserData(userId) {
      await db.$transaction([
        db.personalBest.deleteMany({ where: { userId } }),
        db.workout.deleteMany({ where: { userId } }),
        db.fitnessTest.deleteMany({ where: { userId } }),
        db.diagnostic.deleteMany({ where: { userId } }),
        db.profile.deleteMany({ where: { userId } }),
      ]);
    },
    async deleteAuthUser(userId) {
      // Managed Neon Auth does not expose Better Auth's delete-user endpoint. Users live in the branch's
      // `neon_auth` schema; deleting the row cascades to its sessions and accounts.
      const n = await db.$executeRaw`DELETE FROM neon_auth."user" WHERE id::text = ${userId}`;
      return n > 0;
    },
  };
}

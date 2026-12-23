/** Validation of everything the browser sends to the account/workout API (Zod).
 *  Objects are loose on purpose: fields added by other features (heart rate, drills, coach boat …) pass through
 *  and are stored as raw JSON next to the typed columns. */
import { z } from 'zod';

const num = z.number().finite();
const isoDate = z.string().max(40).refine((s) => !Number.isNaN(Date.parse(s)), 'invalid date');
/** client-generated id: uuid for new runs, `local-<date>-<key>` for runs saved before accounts */
export const clientId = z.string().min(1).max(160).regex(/^[\w.:|\-+]+$/, 'invalid id');

export const EXPERIENCE = ['new', 'some', 'experienced', 'competitive'] as const;
export type Experience = (typeof EXPERIENCE)[number];
export const DEVICE_TYPES = ['water', 'air', 'magnetic', 'other'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const deviceSchema = z.looseObject({
  name: z.string().trim().max(80).optional(),
  type: z.enum(DEVICE_TYPES).optional(),
  adjustableStraps: z.boolean().optional(),
  forceCurve: z.boolean().optional(),
});
export type DeviceProfile = z.infer<typeof deviceSchema>;

const thisYear = () => new Date().getUTCFullYear();

/** PUT /api/profile – partial update; `null` clears a field. The name is required when the profile is created. */
export const profilePatch = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  birthYear: z.number().int().min(1900).max(thisYear()).nullable().optional(),
  weightKg: num.min(20).max(300).nullable().optional(),
  heightCm: num.min(100).max(250).nullable().optional(),
  restingHr: z.number().int().min(25).max(130).nullable().optional(),
  maxHr: z.number().int().min(100).max(240).nullable().optional(),
  experience: z.enum(EXPERIENCE).nullable().optional(),
  device: deviceSchema.nullable().optional(),
  /** the whole settings object from the browser */
  settings: z.record(z.string(), z.unknown()).nullable().optional(),
  onboarded: z.boolean().optional(),
}).strict();
export type ProfilePatch = z.infer<typeof profilePatch>;

/** A workout as the browser stores it (`HistoryRun`) plus optional extra fields. Used for create, checkpoint,
 *  finish and import. */
export const workoutPayload = z.looseObject({
  id: clientId,
  startedAt: isoDate.optional(),
  /** end time (or time of the checkpoint) */
  date: isoDate.optional(),
  key: z.string().min(1).max(80),
  label: z.string().max(200).optional(),
  complete: z.boolean().optional(),
  secs: num.min(0).max(172800),
  dist: num.min(0).max(1_000_000),
  avgP: num.min(0).max(5000).optional(),
  score: num.optional(),
  quality: num.nullable().optional(),
  inZone: num.min(0).max(100).optional(),
  strokes: z.number().int().min(0).max(1_000_000).optional(),
  kcal: num.min(0).optional(),
  /** [time s, distance m] */
  track: z.array(z.tuple([num, num])).max(100_000).optional(),
  /** per-stroke rows; columns may grow (see HistoryRun.strokeData) */
  strokeData: z.array(z.array(z.unknown())).max(50_000).optional(),
  ref: num.min(0).max(1000).optional(),
  technique: z.string().max(40).nullable().optional(),
  drills: z.array(z.unknown()).max(1000).nullable().optional(),
  avgHr: num.min(0).max(260).nullable().optional(),
  maxHr: num.min(0).max(260).nullable().optional(),
  /** heart rate per track point */
  hr: z.array(num.nullable()).max(100_000).optional(),
  source: z.string().max(80).optional(),
  plan: z.unknown().optional(),
  segments: z.unknown().optional(),
});
export type WorkoutPayload = z.infer<typeof workoutPayload>;

/** A step test as stored in the browser (`StoredTest`). */
export const testPayload = z.looseObject({
  date: isoDate,
  map: num.min(0).max(5000),
  ftp: num.min(0).max(5000),
  ref: num.min(0).max(5000),
  done: z.number().int().min(0).max(1000),
  peak: num.min(0).max(10000).optional(),
  maxSpm: num.min(0).max(200).optional(),
  maxHr: num.min(0).max(260).nullable().optional(),
  thresholdHr: num.min(0).max(260).nullable().optional(),
});
export type TestPayload = z.infer<typeof testPayload>;

/** PUT /api/diagnostics – the test mode's results so far (lib/selfTest.ts). */
export const diagnosticPayload = z.object({
  id: clientId,
  results: z.array(z.looseObject({ step: z.string().max(40), state: z.string().max(20) })).max(50),
  /** browser and app versions */
  info: z.record(z.string(), z.string().max(400)).default({}),
}).strict();
export type DiagnosticPayload = z.infer<typeof diagnosticPayload>;

export const IMPORT_BATCH = 10;
/** POST /api/import – one batch of the local history (the browser sends several small batches). */
export const importPayload = z.object({
  workouts: z.array(workoutPayload).max(IMPORT_BATCH).default([]),
  tests: z.array(testPayload).max(100).default([]),
}).strict();
export type ImportPayload = z.infer<typeof importPayload>;

/** First validation issue as a short text for the 400 response. */
export const issueText = (e: z.ZodError) => e.issues.slice(0, 3).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');

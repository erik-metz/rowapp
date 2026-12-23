/** Storage interface of the account/workout API. Every method is scoped to one user: a user can never read
 *  or change another user's rows. Implemented with Prisma (`prismaStore.ts`); tests use an in-memory store. */
import type { ProfilePatch } from '@/lib/account/schemas';
import type { TestRow, WorkoutDetail, WorkoutRow, WorkoutWrite } from '@/lib/account/workoutRow';

export interface ProfileData {
  name: string;
  birthYear: number | null;
  weightKg: number | null;
  heightCm: number | null;
  restingHr: number | null;
  maxHr: number | null;
  experience: string | null;
  device: Record<string, unknown> | null;
  settings: Record<string, unknown> | null;
  onboarded: boolean;
  updatedAt: string;
}

export interface BestData {
  key: string;
  workoutId: string;
  durationS: number;
  distanceM: number;
  achievedAt: string;
  /** [time s, distance m] of that run, for the ghost boat */
  track: [number, number][];
}

export interface AppStore {
  getProfile(userId: string): Promise<ProfileData | null>;
  /** Create or update; `name` must be set when the profile is created (checked by the caller). */
  saveProfile(userId: string, patch: ProfilePatch & { name?: string }): Promise<ProfileData>;

  findWorkout(userId: string, clientId: string): Promise<WorkoutRow | null>;
  /** Create or replace a workout (by userId + clientId), including series and stroke rows. */
  writeWorkout(userId: string, w: WorkoutWrite): Promise<WorkoutRow>;
  /** Newest first. */
  listWorkouts(userId: string, limit: number): Promise<WorkoutRow[]>;
  workoutDetail(userId: string, clientId: string): Promise<WorkoutDetail | null>;
  deleteWorkout(userId: string, clientId: string): Promise<boolean>;
  /** Finished workouts with this plan key, newest first. */
  workoutsByKey(userId: string, key: string): Promise<WorkoutRow[]>;
  setBest(userId: string, key: string, w: WorkoutRow | null): Promise<void>;
  listBests(userId: string): Promise<BestData[]>;

  existingTestIds(userId: string, clientIds: string[]): Promise<Set<string>>;
  createTest(userId: string, t: TestRow): Promise<void>;
  /** Newest first. */
  listTests(userId: string): Promise<TestRow[]>;
  deleteTest(userId: string, clientId: string): Promise<boolean>;

  /** Create or replace one test-mode result. */
  saveDiagnostic(userId: string, clientId: string, data: Record<string, unknown>): Promise<void>;
  /** Newest first. */
  listDiagnostics(userId: string): Promise<{ id: string; at: string; data: unknown }[]>;

  /** Remove every row of this user (account deletion). */
  deleteUserData(userId: string): Promise<void>;
  /** Remove the Neon Auth user (sessions and linked accounts cascade). Returns false if it did not exist. */
  deleteAuthUser(userId: string): Promise<boolean>;
}

import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore } from "./helpers/memoryStore";
import { run } from "./helpers/runs";
import { runPayload } from "@/lib/account/historyStats";

// the signed-in user of the current request (null = signed out)
const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/lib/server/session", () => ({ currentUserId: async () => session.userId }));
vi.mock("@/lib/server/db", () => ({ db: () => null }));

const { setStoreForTests } = await import("@/lib/server/api");
const profile = await import("@/app/api/profile/route");
const workouts = await import("@/app/api/workouts/route");
const workout = await import("@/app/api/workouts/[id]/route");
const finish = await import("@/app/api/workouts/[id]/finish/route");
const testsRoute = await import("@/app/api/tests/route");
const testRoute = await import("@/app/api/tests/[id]/route");
const importRoute = await import("@/app/api/import/route");
const bests = await import("@/app/api/bests/route");
const exportRoute = await import("@/app/api/export/route");
const diagnostics = await import("@/app/api/diagnostics/route");
const accountRoute = await import("@/app/api/account/route");

const req = (method: string, body?: unknown, url = "http://x/api") =>
  new Request(url, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { "content-type": "application/json" } });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const as = (u: string | null) => { session.userId = u; };

let mem: ReturnType<typeof memoryStore>;
beforeEach(() => { mem = memoryStore(); setStoreForTests(mem.store); as(null); });

describe("test mode results", () => {
  it("are replaced while the test runs, exported, and deleted with the account", async () => {
    as("alice");
    const put = (results: unknown[]) => diagnostics.PUT(req("PUT", { id: "t-1", results, info: { app: "14" } }));
    expect((await put([{ step: "rower", state: "running" }])).status).toBe(204);
    expect((await put([{ step: "rower", state: "ok", impulses: [1, 2] }])).status).toBe(204);
    expect((await put([{ step: 1 }])).status).toBe(400);
    const mine = async () => (await (await exportRoute.GET()).json()).diagnostics;
    expect(await mine()).toMatchObject([{ id: "t-1", data: { results: [{ step: "rower", state: "ok", impulses: [1, 2] }], info: { app: "14" } } }]);
    as("bob");
    expect(await mine()).toEqual([]);
    as("alice");
    await accountRoute.DELETE();
    expect(await mine()).toEqual([]);
  });
});

describe("authorization", () => {
  it("every route answers 401 when signed out", async () => {
    const id = "abc";
    const calls: Promise<Response>[] = [
      profile.GET(), profile.PUT(req("PUT", { name: "A" })),
      workouts.GET(req("GET")), workouts.POST(req("POST", runPayload(run()))),
      workout.GET(req("GET"), ctx(id)), workout.PATCH(req("PATCH", runPayload(run())), ctx(id)), workout.DELETE(req("DELETE"), ctx(id)),
      finish.POST(req("POST", runPayload(run())), ctx(id)),
      testsRoute.GET(), testsRoute.POST(req("POST", {})), importRoute.POST(req("POST", {})),
      diagnostics.PUT(req("PUT", {})), bests.GET(), exportRoute.GET(), accountRoute.DELETE(),
    ];
    for (const r of await Promise.all(calls)) expect(r.status).toBe(401);
    expect(mem.counts()).toEqual({ workouts: 0, tests: 0, bests: 0, profiles: 0 });
  });

  it("another user's workout is 404 for read and delete, and never listed", async () => {
    as("alice");
    const p = { ...runPayload(run()), id: "w-1" };
    expect((await finish.POST(req("POST", p), ctx("w-1"))).status).toBe(200);
    as("bob");
    expect((await workout.GET(req("GET"), ctx("w-1"))).status).toBe(404);
    expect((await workout.DELETE(req("DELETE"), ctx("w-1"))).status).toBe(404);
    expect(await (await workouts.GET(req("GET"))).json()).toEqual({ workouts: [] });
    expect(await (await bests.GET()).json()).toEqual({ bests: [] });
    // the same client id from bob creates bob's own workout and leaves alice's untouched
    await finish.POST(req("POST", { ...p, dist: 1 }), ctx("w-1"));
    as("alice");
    const mine = await (await workout.GET(req("GET"), ctx("w-1"))).json();
    expect(mine.workout.distanceM).toBe(5200);
  });

  it("the URL id must match the body", async () => {
    as("alice");
    const r = await workout.PATCH(req("PATCH", { ...runPayload(run()), id: "w-2" }), ctx("w-1"));
    expect(r.status).toBe(400);
  });

  it("invalid bodies are 400", async () => {
    as("alice");
    expect((await workouts.POST(req("POST", { id: "x" }))).status).toBe(400);
    expect((await profile.PUT(req("PUT", { name: "A", hacker: true }))).status).toBe(400);
    expect((await importRoute.POST(new Request("http://x", { method: "POST", body: "{" }))).status).toBe(400);
  });
});

describe("workouts", () => {
  it("checkpoint → finish → late checkpoint keeps the finished data", async () => {
    as("alice");
    const p = { ...runPayload(run()), id: "w-1" };
    expect((await workouts.POST(req("POST", { ...p, secs: 60, dist: 200 }))).status).toBe(201);
    await workout.PATCH(req("PATCH", { ...p, secs: 120, dist: 400 }), ctx("w-1"));
    let w = (await (await workout.GET(req("GET"), ctx("w-1"))).json()).workout;
    expect(w).toMatchObject({ status: "active", durationS: 120, complete: false });
    await finish.POST(req("POST", p), ctx("w-1"));
    await workout.PATCH(req("PATCH", { ...p, secs: 10, dist: 5 }), ctx("w-1"));
    w = (await (await workout.GET(req("GET"), ctx("w-1"))).json()).workout;
    expect(w).toMatchObject({ status: "finished", durationS: 1800, distanceM: 5200, complete: true });
    expect(w.strokeData).toHaveLength(3);
    expect(w.track).toHaveLength(4);
  });

  it("personal best follows finish and delete", async () => {
    as("alice");
    const a = { ...runPayload(run({ dist: 5000 })), id: "a" }, b = { ...runPayload(run({ dist: 5400 })), id: "b" };
    await finish.POST(req("POST", a), ctx("a"));
    await finish.POST(req("POST", b), ctx("b"));
    let list = (await (await bests.GET()).json()).bests;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: "time|30|mod", workoutId: "b", distanceM: 5400 });
    expect(list[0].track).toHaveLength(4);
    expect((await workout.DELETE(req("DELETE"), ctx("b"))).status).toBe(204);
    list = (await (await bests.GET()).json()).bests;
    expect(list[0]).toMatchObject({ workoutId: "a" });
  });
});

describe("local import", () => {
  it("is idempotent", async () => {
    as("alice");
    const body = {
      workouts: [runPayload(run({ date: "2026-12-01T10:00:00.000Z" })), runPayload(run({ date: "2026-12-02T10:00:00.000Z", dist: 6000 }))],
      tests: [{ date: "2026-12-01T09:00:00.000Z", map: 120, ftp: 90, ref: 85, done: 7, peak: 150, maxSpm: 30 }],
    };
    const first = await (await importRoute.POST(req("POST", body))).json();
    expect(first).toEqual({ workouts: { created: 2, skipped: 0 }, tests: { created: 1, skipped: 0 } });
    const again = await (await importRoute.POST(req("POST", body))).json();
    expect(again).toEqual({ workouts: { created: 0, skipped: 2 }, tests: { created: 0, skipped: 1 } });
    expect(mem.counts()).toMatchObject({ workouts: 2, tests: 1, bests: 1 });
    expect((await (await bests.GET()).json()).bests[0].distanceM).toBe(6000);
    // the same test posted later (upload queue) is not duplicated either
    expect((await testsRoute.POST(req("POST", body.tests[0]))).status).toBe(200);
    expect((await (await testsRoute.GET()).json()).tests).toHaveLength(1);
    // a test is deleted only for its owner
    const id = (await (await testsRoute.GET()).json()).tests[0].id as string;
    as("bob");
    expect((await testRoute.DELETE(req("DELETE"), ctx(id))).status).toBe(404);
    as("alice");
    expect((await testRoute.DELETE(req("DELETE"), ctx(id))).status).toBe(204);
    expect((await (await testsRoute.GET()).json()).tests).toHaveLength(0);
    expect((await testRoute.DELETE(req("DELETE"), ctx(id))).status).toBe(404);
  });
});

describe("profile, export and deletion", () => {
  it("needs a name to create the profile, then accepts partial updates", async () => {
    as("alice");
    expect((await profile.PUT(req("PUT", { weightKg: 80 }))).status).toBe(400);
    expect((await profile.PUT(req("PUT", { name: "Alice", settings: { ref: 40, coachBoat: true } }))).status).toBe(200);
    const r = await (await profile.PUT(req("PUT", { weightKg: 80 }))).json();
    expect(r.profile).toMatchObject({ name: "Alice", weightKg: 80, settings: { ref: 40, coachBoat: true } });
  });

  it("exports only the user's own data and deletes everything", async () => {
    as("alice");
    await profile.PUT(req("PUT", { name: "Alice" }));
    await finish.POST(req("POST", { ...runPayload(run()), id: "a" }), ctx("a"));
    as("bob");
    await finish.POST(req("POST", { ...runPayload(run()), id: "b" }), ctx("b"));
    as("alice");
    const res = await exportRoute.GET();
    expect(res.headers.get("content-disposition")).toContain("attachment");
    const data = await res.json();
    expect(data.workouts.map((w: { id: string }) => w.id)).toEqual(["a"]);
    expect(data.profile.name).toBe("Alice");
    const del = await accountRoute.DELETE();
    expect(await del.json()).toEqual({ dataDeleted: true, userDeleted: true });
    expect(mem.deletedUsers).toEqual(["alice"]);
    expect(mem.counts()).toEqual({ workouts: 1, tests: 0, bests: 1, profiles: 0 }); // bob's remain
  });
});

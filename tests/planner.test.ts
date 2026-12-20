import { expect, it, vi, afterEach } from "vitest";
import { assign, solve, type RequestPlan } from "@/lib/recommend/planner";
import { active, parseCycle, snapshot } from "@/lib/abyss";
import { parseGood } from "@/lib/good";
import { POST } from "@/app/api/coach/route";
import { retrieve } from "@/lib/advice";
import demo from "@/public/demo.good.json";
import type { Catalog } from "@/lib/enka/catalog";

it("finds the non-greedy allocation and agrees with exhaustive two-player assignments", () => {
  for (let k = 1; k < 40; k++) {
    const matrix = Array.from({ length: 6 }, (_, i) => [
      (i * k + 6) % 13,
      (i * k * k + 10) % 17,
    ]);
    const [a, b] = assign(matrix, 2, (row, i) => row[i]);
    expect(a).not.toBe(b);
    expect(a![0] + b![1]).toBe(
      Math.max(
        ...matrix.flatMap((x) =>
          matrix.filter((y) => y !== x).map((y) => x[0] + y[1]),
        ),
      ),
    );
  }
  expect(assign([1], 2, (_, i) => (i ? 4 : -Infinity))).toEqual([undefined, 1]);
});
it("handles regional rollover and malformed data", () => {
  const t = Date.parse("2026-12-15T20:00:00Z");
  expect(active(snapshot, 8, t)).toBe(true);
  expect(active(snapshot, -5, t)).toBe(false);
  expect(active(snapshot, 8, Date.parse("2027-01-15T20:00:00Z"))).toBe(false);
  expect(parseCycle("<h2>No data</h2>")).toBeUndefined();
});
const names = [
  "Nahida",
  "Xingqiu",
  "Kuki Shinobu",
  "Fischl",
  "Bennett",
  "Xiangling",
  "Sucrose",
  "Yelan",
  "Kaeya",
  "Jean",
];
const catalog: Catalog = {
  avatars: {},
  weapons: {},
  loc: {},
  curves: {},
  relics: { Items: {}, Sets: {} },
  affixes: {},
  namecards: {},
  relicLevels: { "5": { "21": { "2": 4780 } } },
};
names.forEach((name, i) => {
  catalog.loc[i + 1] = name;
  catalog.avatars[i + 1] = {
    NameTextMapHash: i + 1,
    Element: [
      "Grass",
      "Water",
      "Electric",
      "Electric",
      "Fire",
      "Fire",
      "Wind",
      "Water",
      "Ice",
      "Wind",
    ][i],
    QualityType: "QUALITY_ORANGE",
    WeaponType: "WEAPON_SWORD_ONE_HAND",
    BaseProps: { 1: 1000, 4: 400 },
    SkillOrder: [1, 2, 3],
  };
});
demo.weapons.forEach(({ key }, i) => {
  catalog.loc[i + 30] = key;
  catalog.weapons[i + 30] = {
    NameTextMapHash: i + 30,
    WeaponType: 1,
    Rarity: 4,
    BaseProps: { "4": 100 + i },
    BasePromote: [],
    PropGrowCurves: {},
    Icon: "",
  };
});
const req: RequestPlan = {
  catalog,
  good: parseGood(demo)!,
  goal: { archetype: "Reaction team", reaction: "Hyperbloom" },
  second: { archetype: "Hybrid", reaction: "Vaporize" },
  protect: ["1"],
  allowDonors: false,
  keepLocks: true,
  sustain: false,
  deep: false,
  anemoBonus: false,
};
it("solves both halves with separate copies, immutable input and protected gear", () => {
  const original = JSON.stringify(req.good);
  const result = solve(req);
  expect(result.length).toBeGreaterThan(0);
  for (const option of result) {
    const rows = option.halves.flatMap((h) => h.rows);
    expect(new Set(rows.map((r) => r.p.id)).size).toBe(8);
    expect(new Set(rows.map((r) => r.weapon!.copy)).size).toBe(8);
    expect(
      new Set(rows.flatMap((r) => r.moves.map((m) => m.artifact.id))).size,
    ).toBe(40);
    for (const row of rows.filter((r) => r.p.id === "1")) {
      expect(row.weaponChanged).toBe(false);
      expect(row.moves.some((m) => m.changed)).toBe(false);
    }
  }
  expect(JSON.stringify(req.good)).toBe(original);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("does not call providers without credentials or consent", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const r = () =>
    new Request("https://example.org/api/coach", {
      method: "POST",
      headers: {
        origin: "https://example.org",
        "content-type": "application/json",
        "content-length": "2",
      },
      body: "{}",
    });
  vi.stubEnv("OPENAI_API_KEY", "");
  expect((await POST(r())).status).toBe(503);
  vi.stubEnv("OPENAI_API_KEY", "test");
  expect((await POST(r())).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
it("runs a bounded tool call with a fake provider and rejects unknown sources", async () => {
  vi.stubEnv("OPENAI_API_KEY", "test");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://test.invalid");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "mock");
  for (const id of ["energy", "fabrication"]) {
    const answer = { text: "Check burst uptime.", sources: [id] };
    const payloads = [
      { result: 1 },
      { result: 1 },
      { result: null },
      {
        data: Array.from({ length: 7 }, () => ({
          embedding: Array(256).fill(0),
        })),
      },
      { result: "OK" },
      {
        output: [
          {
            type: "function_call",
            arguments: "{}",
            call_id: "test",
            name: "inspectBuild",
          },
        ],
      },
      {
        output: [
          { type: "message", content: [{ text: JSON.stringify(answer) }] },
        ],
      },
    ];
    const fake = vi.fn(async () => Response.json(payloads.shift()));
    vi.stubGlobal("fetch", fake);
    const result = await POST(
      new Request("https://example.org/api/coach", {
        method: "POST",
        headers: {
          origin: "https://example.org",
          "content-type": "application/json",
          "content-length": "100",
        },
        body: JSON.stringify({
          consent: true,
          evidence: ["Jean · 145% ER"],
          query: "energy recharge",
        }),
      }),
    );
    expect(fake).toHaveBeenCalledTimes(7);
    expect(result.status).toBe(id === "energy" ? 200 : 502);
  }
});
it("retrieves topic evidence and abstains on unknown requests", () => {
  expect(retrieve("burst energy")[0].id).toBe("energy");
  expect(retrieve("unrelated")).toEqual([]);
});

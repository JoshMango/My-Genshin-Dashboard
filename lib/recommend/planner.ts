import { buildCharacter, characterGroup } from "@/lib/builds";
import type { Catalog } from "@/lib/enka/catalog";
import { normalizeGood, type Good } from "@/lib/good";
import {
  slots,
  type Character,
  type Artifact,
  type StatKey,
} from "@/lib/model";
import { estimator, templates } from "@/lib/sim/estimate";
import type { Team, Goal } from "@/lib/teams";
import { recommendBuild, artifactScore } from "./artifacts";
import { discover } from "./discovery";

export type RequestPlan = {
  good: Good;
  catalog: Catalog;
  goal: Goal;
  ids?: string[];
  second?: Goal;
  protect: string[];
  allowDonors: boolean;
  keepLocks: boolean;
  sustain: boolean;
  deep: boolean;
  anemoBonus: boolean;
  rooms?: string[][];
  objective?: "fit" | "damage";
};
type Inventory = ReturnType<typeof normalizeGood>;
type Copy = Inventory["inventory"][number];

// Each mask represents the players equipped so far. Descending masks prevent
// assigning the same physical copy twice. A player needs at most n top choices
// since at most n-1 of those can be occupied by other players.
export function assign<T>(
  pool: T[],
  n: number,
  value: (item: T, i: number) => number,
) {
  if (n < 1 || n > 8) throw Error("Select one to eight characters.");
  const scores = pool.map((item) =>
    Array.from({ length: n }, (_, i) => value(item, i)),
  );
  const shortlist = new Set<number>();
  for (let i = 0; i < n; i++)
    scores
      .map((s, k) => ({ v: s[i], k }))
      .filter((e) => Number.isFinite(e.v))
      .sort((a, b) => b.v - a.v)
      .slice(0, n)
      .forEach((e) => shortlist.add(e.k));
  const best = Array(1 << n).fill(-Infinity) as number[];
  const path: Array<(T | undefined)[]> = [];
  best[0] = 0;
  path[0] = Array(n).fill(undefined);
  for (const k of shortlist) {
    for (let mask = best.length - 1; mask >= 0; mask--) {
      if (!Number.isFinite(best[mask])) continue;
      for (let i = 0; i < n; i++) {
        const next = mask | (1 << i);
        if (next === mask) continue;
        const score = best[mask] + scores[k][i];
        if (score > best[next]) {
          best[next] = score;
          path[next] = path[mask].slice();
          path[next][i] = pool[k];
        }
      }
    }
  }
  return path[best.indexOf(Math.max(...best))];
}

function lineup(ids: string[], goal: Goal, owned: Character[]): Team {
  const members = ids.map((id) => owned.find((c) => c.id === id));
  if (ids.length !== 4 || members.some((c) => !c))
    throw Error("A selected character is missing from this GOOD snapshot.");
  return {
    id: "",
    name: members.map((c) => c!.name).join(" / "),
    goal,
    slots: members as Character[],
  };
}

export function pairs(input: RequestPlan, owned: Character[]) {
  const { goal, second, ids, sustain, deep } = input;
  if (ids) return [{ teams: [lineup(ids, goal, owned)], score: 0 }];
  const search = (goal: Goal, pool: Character[]) =>
    discover({
      goal,
      owned: pool,
      allowUnowned: false,
      requireSustain: sustain,
      previews: [],
      mustInclude: "",
      exclude: "",
      limit: deep ? 25 : 10,
    }).results.filter((r) => !sustain || !r.missing.includes("sustain"));
  function penalty(ids: string[], side: number) {
    const rooms = input.rooms?.[side] ?? [];
    const warnings: string[] = [];
    for (const c of owned) {
      if (!ids.includes(c.id) || !c.element) continue;
      for (const [j, room] of rooms.entries()) {
        const match = room.match(
          new RegExp(c.element + "(?: / [A-Za-z]+)*(?: RES)?\\s+(\\d+)%", "i"),
        );
        if (match && Number(match[1]) >= 40)
          warnings.push(
            "12-" +
              (j + 1) +
              " · " +
              c.name +
              " faces " +
              match[1] +
              "% " +
              c.element +
              " resistance.",
          );
      }
    }
    return warnings;
  }
  const first = search(goal, owned);
  const choices = first.flatMap((a) => {
    const team = lineup(a.ids, goal, owned);
    if (!second) return [{ teams: [team], score: a.score }];
    const used = new Set(a.ids.map(characterGroup));
    const other = owned.filter((c) => !used.has(characterGroup(c.id)));
    const b = search(second, other).sort((x, y) => rank(y) - rank(x))[0];
    function rank(r: typeof a) {
      return (
        r.score -
        penalty(r.ids, 1).length * 2 +
        (input.anemoBonus &&
        r.ids.some((id) =>
          other.some((c) => c.id === id && c.element === "Anemo"),
        )
          ? 4
          : 0)
      );
    }
    return b
      ? [
          {
            teams: [team, lineup(b.ids, second, other)],
            score: a.score + rank(b) - penalty(a.ids, 0).length * 2,
          },
        ]
      : [];
  });
  return choices
    .sort((a, b) => b.score - a.score)
    .slice(0, deep ? 5 : 3)
    .map((choice) => ({
      ...choice,
      warnings: choice.teams.map((t, i) =>
        penalty(
          t.slots.map((c) => c!.id),
          i,
        ),
      ),
    }));
}

export function solve(input: RequestPlan) {
  const { good, catalog, protect, allowDonors, keepLocks } = input;
  const inv = normalizeGood(good, catalog);
  const options = pairs(input, inv.characters);
  if (!options.length)
    throw Error(
      "No matching lineup in this search. Try a different reaction, remove the sustain requirement or increase search depth.",
    );
  const results = options.map((option) => {
    const { teams, score } = option;
    const players = teams.flatMap((t) => t.slots as Character[]);
    if (
      new Set(players.map((c) => characterGroup(c.id))).size !== players.length
    )
      throw Error("A character cannot appear twice.");
    const profiles = players.map((c, i) =>
      recommendBuild(c, teams[Math.floor(i / 4)]),
    );
    function permitted(
      location: string,
      locked: boolean | undefined,
      i: number,
    ) {
      const owner = inv.owners.get(location);
      if (owner === players[i].id) return true;
      if (protect.includes(players[i].id) || (keepLocks && locked))
        return false;
      return (
        !location ||
        (!!owner &&
          !protect.includes(owner) &&
          (allowDonors || players.some((p) => p.id === owner)))
      );
    }
    const weights = profiles.map((p, i) => ({
      ...p.weights,
      enerRech_:
        (players[i].stats.enerRech_ ?? 100) < p.er[0]
          ? 1.25
          : p.weights.enerRech_,
    }));
    const weapons = assign(inv.inventory, players.length, (w, i) => {
      const current = players[i].weapon as Copy | undefined;
      if (keepLocks && current?.lock && current.copy !== w.copy)
        return -Infinity;
      if (w.type !== players[i].weaponType || !permitted(w.location, w.lock, i))
        return -Infinity;
      let points = w.level / 3 + w.refinement;
      for (const stat of w.stats)
        points +=
          stat.key === "atk"
            ? stat.value * (profiles[i].role === "trigger" ? 0.005 : 0.045)
            : stat.value *
              (weights[i][stat.key] ?? 0) *
              (stat.key === "eleMas" ? 0.35 : 1);
      return (
        1000 + points + (inv.owners.get(w.location) === players[i].id ? 2 : 0)
      );
    });
    const pieces: Artifact[][] = players.map(() => []);
    for (const slot of slots) {
      const pool = inv.artifacts.filter((a) => a.slot === slot);
      const chosen = assign(pool, players.length, (a, i) => {
        const location = inv.locations.get(a.id) ?? "";
        if (!permitted(location, a.lock, i)) return -Infinity;
        const current = players[i].artifacts.find((p) => p.slot === slot);
        if (keepLocks && current?.lock && current.id !== a.id) return -Infinity;
        const others = [
          ...pieces[i],
          ...players[i].artifacts.filter(
            (p) => slots.indexOf(p.slot) > slots.indexOf(slot),
          ),
        ];
        const count = others.filter(
          (p) => p.setId && p.setId === a.setId,
        ).length;
        const breakpoint =
          (count === 1 || count === 3) && profiles[i].sets.includes(a.setName);
        return (
          1000 +
          artifactScore(a, profiles[i]) * (0.5 + a.level / 40) +
          (breakpoint ? 18 : 0) +
          (a.id === current?.id ? 3 : 0)
        );
      });
      chosen.forEach((a, i) => {
        if (a) pieces[i].push(a);
      });
    }
    const proposed = players.map((p, i) =>
      buildCharacter(p.id, catalog, {
        source: "good",
        level: p.level,
        ascension: p.ascension,
        constellation: p.constellation,
        talents: p.talents.map((t) => t.level),
        weapon: weapons[i],
        artifacts: pieces[i],
      }),
    );
    return {
      score,
      halves: teams.map((team, h) => {
        const start = h * 4;
        const next = { ...team, slots: proposed.slice(start, start + 4) };
        const rotation = templates[team.goal.archetype];
        const before = estimator.simulate({ team, rotation });
        const after = estimator.simulate({ team: next, rotation });
        const rows = next.slots.map((p, j) => {
          const index = start + j,
            old = players[index],
            profile = profiles[index];
          const weapon = weapons[index];
          const from = (location: string) =>
            inv.characters.find((c) => c.id === inv.owners.get(location))
              ?.name ??
            (location || "Bag");
          const moves = p.artifacts.map((a) => ({
            artifact: a,
            from: from(inv.locations.get(a.id) ?? ""),
            changed: !old.artifacts.some((b) => a.id === b.id),
          }));
          const targets: Partial<Record<StatKey, number[]>> = {};
          if (profile.er.length) targets.enerRech_ = profile.er;
          if (profile.priority.includes("eleMas")) targets.eleMas = profile.em;
          if (
            profile.role !== "trigger" &&
            profile.priority.includes("critRate_") &&
            profile.crit.length === 2
          ) {
            targets.critRate_ = [profile.crit[0]];
            targets.critDMG_ = [profile.crit[1]];
          }
          return {
            old,
            p,
            profile,
            moves,
            targets,
            weapon,
            weaponFrom: weapon ? from(weapon.location) : "",
            weaponChanged:
              weapon?.copy !== (old.weapon as Copy | undefined)?.copy,
          };
        });
        const warnings =
          "warnings" in option && Array.isArray(option.warnings)
            ? (option.warnings[h] as string[])
            : [];
        const upgrades = next.slots
          .flatMap((p, i) => {
            const variants: { label: string; build: Character }[] = [];
            if (p.level < 90)
              variants.push({
                label: "Character Lv. 90, fully ascended",
                build: buildCharacter(p.id, catalog, {
                  source: "good",
                  level: 90,
                  ascension: 6,
                  weapon: p.weapon,
                  artifacts: p.artifacts,
                  constellation: p.constellation,
                  talents: p.talents.map((t) => t.level),
                }),
              });
            for (const [j, t] of p.talents.entries())
              if (
                t.level < 10 &&
                t.level < ([1, 1, 2, 4, 6, 8, 10][p.ascension] ?? 0)
              )
                variants.push({
                  label: t.name + " Lv. " + (t.level + 1),
                  build: {
                    ...p,
                    talents: p.talents.map((a, k) =>
                      j === k ? { ...a, level: a.level + 1 } : a,
                    ),
                  },
                });
            return variants.map((v) => ({
              name: p.name,
              label: v.label,
              gain: Math.round(
                estimator.simulate({
                  rotation,
                  team: {
                    ...next,
                    slots: next.slots.map((c, k) => (k === i ? v.build : c)),
                  },
                }).dps - after.dps,
              ),
            }));
          })
          .filter((u) => u.gain > 0)
          .sort((a, b) => b.gain - a.gain)
          .slice(0, 4);
        return {
          team,
          next,
          rows,
          before,
          after,
          rotation,
          warnings,
          upgrades,
        };
      }),
    };
  });
  const damage = (plan: (typeof results)[number]) =>
    Math.min(...plan.halves.map((h) => h.after.dps));
  return input.objective === "damage"
    ? results.sort((a, b) => damage(b) - damage(a))
    : results;
}
export type Plans = ReturnType<typeof solve>;

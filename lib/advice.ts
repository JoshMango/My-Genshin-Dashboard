import type { Plans } from "@/lib/recommend/planner";
export const guides = [
  [
    "energy",
    "Burst uptime, recharge, ER, battery, particles",
    "If bursts miss their window, check who catches particles and how often skills generate them. Repeat a rotation before trading recharge for damage.",
    "https://library.keqingmains.com/combat-mechanics/energy",
  ],
  [
    "trigger",
    "Hyperbloom, Burgeon, Bloom, transformative trigger, EM",
    "Level the character triggering the reaction and check their Elemental Mastery. The character creating the Dendro Core may be different from the one detonating it.",
    "https://keqingmains.com/q/shinobu-quickguide/",
  ],
  [
    "stats",
    "CRIT, attack, scaling, artifact stats, weapon upgrades",
    "Compare useful stats with the same rotation. Check lost set bonuses and conditional effects before making a swap.",
    "https://library.keqingmains.com/combat-mechanics/damage/damage-formula",
  ],
  [
    "simulation",
    "Simulate, DPS, gcsim, rotation, damage, compare",
    "Keep enemy and rotation settings fixed for gear comparisons. Test the generated action order and check the supported roster before interpreting DPS.",
    "https://docs.gcsim.app/guides/understanding_config_files/",
  ],
  [
    "abyss",
    "Abyss, floor, halves, stars, chamber, enemy resistances",
    "Keep one loadout per half. Check each chamber for resistance and mechanics. A generic damage estimate cannot establish a timed clear.",
    "https://senjeyb.github.io/gi-rec/en/abyss/",
  ],
  [
    "gear",
    "GOOD, inventory, locks, conflicts, swap, items, equipment, artifacts",
    "Each copy can be equipped once. Review the previous holder and protect builds that must stay unchanged before rerunning the search.",
    "https://github.com/frzyc/genshin-optimizer/tree/master/libs/gi/good",
  ],
] as const;
export function retrieve(query: string, semantic: number[] = []) {
  const tokens = new Set(query.toLowerCase().match(/[a-z0-9]+/g));
  return guides
    .map(([id, title, body, url], i) => {
      const words = new Set(title.toLowerCase().match(/[a-z0-9]+/g));
      const hits = [...tokens].filter((w) => words.has(w)).length;
      return { id, title, body, url, score: hits + 3 * (semantic[i] ?? 0) };
    })
    .filter((g) => g.score > 0.75)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
export function planEvidence(plan: Plans[number]) {
  return plan.halves.flatMap((h, i) => [
    "Half " +
      (i + 1) +
      " " +
      h.team.goal.reaction +
      " generic estimated DPS " +
      Math.round(h.before.dps) +
      " to " +
      Math.round(h.after.dps),
    ...h.rows.map(
      (r) =>
        r.p.name +
        " · " +
        r.profile.role +
        " · " +
        (r.weapon?.name ?? "unarmed") +
        " · ER " +
        Math.round(r.p.stats.enerRech_ ?? 100) +
        "% · EM " +
        Math.round(r.p.stats.eleMas ?? 0) +
        " · " +
        r.moves.filter((m) => m.changed).length +
        " artifact swaps",
    ),
  ]);
}

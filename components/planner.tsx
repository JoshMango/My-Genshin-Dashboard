"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { active, source, snapshot } from "@/lib/abyss";
import { saveJson } from "@/lib/browser-state";
import { loadCatalog } from "@/lib/enka/catalog";
import { formatStat, statLabels, type StatKey } from "@/lib/model";
import {
  reactions,
  type Reaction,
  type Team,
  type Goal,
  roles,
} from "@/lib/teams";
import type { Plans, RequestPlan } from "@/lib/recommend/planner";
import { useDashboard } from "./dashboard-state";
import { GameIcon } from "./game-icon";
import { Coach } from "./coach";

type Half = Plans[number]["halves"][number];
function Side({ half, index }: { half: Half; index: number }) {
  const { team, next, rows, before, after, rotation } = half;
  const { setDraft, saved, setSaved } = useDashboard();
  const [message, setMessage] = useState("");
  const router = useRouter();
  const complete = rows.every((r) => r.weapon && r.p.artifacts.length === 5);
  const swaps = rows.reduce(
    (n, r) =>
      n + Number(r.weaponChanged) + r.moves.filter((m) => m.changed).length,
    0,
  );
  const delta = Math.round(after.dps - before.dps);
  const changes = rows.flatMap((r) => [
    ...(r.weaponChanged && r.weapon
      ? [
          r.weapon.name +
            " (" +
            r.weapon.copy +
            ") · " +
            r.weaponFrom +
            " → " +
            r.p.name,
        ]
      : []),
    ...r.moves
      .filter((m) => m.changed)
      .map(
        (m) =>
          m.artifact.slot +
          " (" +
          m.artifact.id +
          ") · " +
          m.from +
          " → " +
          r.p.name,
      ),
  ]);
  return (
    <section className="stack plan-side">
      <h3>
        {index === 0 ? "First" : "Second"} half · {team.goal.reaction}
      </h3>
      <p>{team.name}</p>
      {half.warnings.map((w) => (
        <p key={w}>{w}</p>
      ))}
      <div className="plan-metrics">
        <div>
          Equipped<strong>{Math.round(before.dps).toLocaleString("en")}</strong>
        </div>
        <div>
          Proposed<strong>{Math.round(after.dps).toLocaleString("en")}</strong>
        </div>
        <div>
          Estimated DPS Δ
          <strong>
            {delta > 0 ? "+" : ""}
            {delta.toLocaleString("en")}{" "}
            {before.dps > 0
              ? "(" + Math.round((100 * delta) / before.dps) + "%)"
              : ""}
          </strong>
        </div>
      </div>
      <p className="muted">
        Generic single-target estimate · {rotation.seconds}s · Lv.{" "}
        {rotation.enemyLevel} · {rotation.resistance}% RES. Excludes encounter
        effects and conditional passives.{" "}
        {after.trigger && "Modeled trigger · " + after.trigger}
      </p>
      {half.upgrades.length > 0 && (
        <details>
          <summary>Future upgrades · estimated impact</summary>
          <p className="muted">
            Each change is tested separately against proposed gear. This ranks
            potential damage, excluding resource cost and effects on healing.
          </p>
          {half.upgrades.map((u) => (
            <p key={u.name + u.label}>
              {u.name} · {u.label} · +{u.gain} estimated DPS
            </p>
          ))}
        </details>
      )}
      {!complete && (
        <p>
          Incomplete build. Missing compatible gear under these constraints.
          Treat estimates as partial.
        </p>
      )}
      {delta <= 0 && (
        <p>
          No estimated damage gain. Keep the current setup unless the proposed
          swaps improve energy or support.
        </p>
      )}
      <details>
        <summary>{swaps} equipment changes</summary>
        {changes.map((c) => (
          <p key={c}>{c}</p>
        ))}
      </details>
      <div className="plan-grid">
        {rows.map(
          ({
            old,
            p,
            profile,
            targets,
            moves,
            weapon,
            weaponFrom,
            weaponChanged,
          }) => {
            const stats = Array.from(
              new Set<StatKey>([
                "hp",
                "atk",
                "def",
                "eleMas",
                "enerRech_",
                "critRate_",
                "critDMG_",
                ...profile.main.Goblet,
                "heal_",
              ]),
            );
            const gap = profile.er[0] - (p.stats.enerRech_ ?? 100);
            return (
              <article key={p.id} className="plan-member stack">
                <div className="input-row">
                  <GameIcon src={p.icon} size={48} alt="" />
                  <div>
                    <h4>{p.name}</h4>
                    <span>
                      {profile.role === "trigger"
                        ? "Reaction trigger"
                        : roles[profile.role]}{" "}
                      · Lv. {p.level} · C{p.constellation}
                    </span>
                  </div>
                </div>
                <p>
                  {weaponChanged && <>{old.weapon?.name ?? "Empty"} → </>}
                  <strong>
                    {weapon
                      ? weapon.name +
                        " · R" +
                        weapon.refinement +
                        " · Lv. " +
                        weapon.level
                      : "No compatible weapon"}
                  </strong>
                  {weapon && (
                    <small>
                      {weapon.copy} · {weaponFrom}
                    </small>
                  )}
                </p>
                <p>Suggested sets · {profile.sets.join(" / ")}</p>
                <p>
                  Sands / Goblet / Circlet ·{" "}
                  {[
                    profile.main.Sands,
                    profile.main.Goblet,
                    profile.main.Circlet,
                  ]
                    .map((s) => statLabels[s[0]])
                    .join(" / ")}
                </p>
                <p>
                  Priority ·{" "}
                  {profile.priority.map((k) => statLabels[k]).join(" › ")}
                </p>
                {gap > 0 && (
                  <p>
                    Check burst uptime first. About {Math.ceil(gap)}% ER below
                    the profile minimum.
                  </p>
                )}
                {p.level < 90 && profile.role === "trigger" && (
                  <p>
                    Prioritize character levels for transformative reactions.
                  </p>
                )}
                {moves.length < 5 && (
                  <p>
                    {5 - moves.length} missing slots. Check unused pieces before
                    farming.
                  </p>
                )}
                <details>
                  <summary>Compare stats &amp; targets</summary>
                  <table>
                    <thead>
                      <tr>
                        <th>Stat</th>
                        <th>Now</th>
                        <th>Plan</th>
                        <th>Aim</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.map((key) => (
                        <tr key={key}>
                          <td>{statLabels[key]}</td>
                          {[old, p].map((c, i) => (
                            <td key={i}>
                              {c.stats[key] === undefined
                                ? "—"
                                : formatStat({ key, value: c.stats[key] })}
                            </td>
                          ))}
                          <td>
                            {targets[key]
                              ?.map((value) => formatStat({ key, value }))
                              .join("–") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="muted">
                    Unbuffed estimates. Dashes indicate missing data or no
                    profile target. ER assumes a generic rotation and a 15-point
                    reduction with a same-element teammate. Actual particle
                    generation varies.
                  </p>
                </details>
                <details>
                  <summary>Artifact checklist · {moves.length}/5</summary>
                  {moves.map(({ artifact: a, from, changed }) => (
                    <div className="plan-piece" key={a.id}>
                      <strong>
                        {a.slot} · {a.setName} +{a.level}
                      </strong>
                      <p>
                        {changed ? "Move from " + from : "Keep"} · {a.id} ·{" "}
                        {statLabels[a.main.key]} {formatStat(a.main)}
                      </p>
                      <small>
                        {a.substats
                          .map((s) => statLabels[s.key] + " " + formatStat(s))
                          .join(" · ")}
                      </small>
                    </div>
                  ))}
                </details>
                {profile.guideUrl && (
                  <a href={profile.guideUrl} target="_blank" rel="noreferrer">
                    Character guide ↗
                  </a>
                )}
              </article>
            );
          },
        )}
      </div>
      <div className="input-row">
        <button
          onClick={() => {
            setDraft(next);
            router.push("/compare?simulate=1");
          }}
        >
          Simulate proposed team
        </button>
        <button
          className="quiet"
          onClick={() => {
            setDraft(team);
            router.push("/compare");
          }}
        >
          Compare equipped
        </button>
        <button
          className="quiet"
          onClick={() =>
            setMessage(
              saved.length < 100 &&
                setSaved([
                  ...saved,
                  {
                    ...next,
                    id: crypto.randomUUID(),
                    name: ("Plan · " + next.name).slice(0, 60),
                  },
                ])
                ? "Saved a copy to Teams."
                : "Could not save this team.",
            )
          }
        >
          Save proposed team
        </button>
      </div>
      <p role="status">{message}</p>
    </section>
  );
}
function goalFor(r: string): Goal {
  return {
    reaction: (r || "Vaporize") as Reaction,
    archetype: r ? "Reaction team" : "Hybrid",
  };
}

export function Planner({ fixed }: { fixed?: Team }) {
  const { good, roster } = useDashboard();
  const [paired, setPaired] = useState(false);
  const [first, setFirst] = useState("Hyperbloom");
  const [second, setSecond] = useState("");
  const [allowDonors, setDonors] = useState(false);
  const [keepLocks, setLocks] = useState(true);
  const [sustain, setSustain] = useState(false);
  const [protect, setProtect] = useState<string[]>([]);
  const [deep, setDeep] = useState(false);
  const [damage, setDamage] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState<Plans>();
  const [choice, setChoice] = useState(0);
  const [feed, setFeed] = useState({ cycle: snapshot, fallback: true });
  const [offset, setOffset] = useState(8);
  const job = useRef<Worker | null>(null);
  const revision = useRef(0);
  useEffect(() => {
    if (!paired) return;
    const controller = new AbortController();
    fetch("/api/abyss", { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.cycle) setFeed(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [paired]);
  useEffect(
    () => () => {
      revision.current++;
      job.current?.terminate();
    },
    [],
  );
  const current = active(feed.cycle, offset);
  function reset() {
    revision.current++;
    job.current?.terminate();
    setRunning(false);
    setPlans(undefined);
    setChoice(0);
    setError("");
  }
  async function run() {
    if (!good) return;
    reset();
    const token = revision.current;
    setRunning(true);
    try {
      const catalog = await loadCatalog();
      if (token !== revision.current) return;
      const worker = new Worker(
        new URL("../lib/recommend/planner-worker.ts", import.meta.url),
      );
      job.current = worker;
      worker.onmessage = ({ data }) => {
        if (token !== revision.current) return;
        setRunning(false);
        setPlans(data.plans);
        setError(data.error ?? "");
        worker.terminate();
      };
      worker.onerror = () => {
        if (token === revision.current) {
          reset();
          setError("Planner failed. Try a smaller search.");
        }
      };
      const request: RequestPlan = {
        good,
        catalog,
        ids: fixed?.slots.map((c) => c!.id),
        goal: fixed?.goal ?? goalFor(first),
        second: paired ? goalFor(second) : undefined,
        rooms:
          paired && current ? feed.cycle.halves.map((h) => h.rooms) : undefined,
        objective: damage ? "damage" : "fit",
        protect,
        allowDonors,
        keepLocks,
        sustain,
        deep,
        anemoBonus:
          paired && current && /Anemo/i.test(feed.cycle.halves[1].buff),
      };
      worker.postMessage(request);
    } catch {
      if (token === revision.current) {
        reset();
        setError(
          "Could not load the game catalog or start the planner. Retry when online.",
        );
      }
    }
  }
  if (!good || roster.imported.length < 4)
    return (
      <div className="panel stack">
        <h2>Plan builds &amp; Abyss teams</h2>
        <p>
          Import a GOOD file with at least four recognized characters, or eight
          for both halves. Only this snapshot is used.
        </p>
        <Link href="/">Open roster import</Link>
        <a download href="/demo.good.json">
          Download demo GOOD file
        </a>
      </div>
    );
  const selected = plans?.[choice];
  return (
    <div className="stack plan">
      <div className="panel stack">
        <h2>{fixed ? "Equipment plan" : "Builds & Abyss"}</h2>
        <p>
          GOOD only · {roster.imported.length} characters ·{" "}
          {good.weapons?.length ?? 0} weapons · {good.artifacts?.length ?? 0}{" "}
          artifacts. Planning leaves the snapshot unchanged.
        </p>
        <fieldset className="stack" onChange={reset}>
          {!fixed && (
            <>
              <div className="input-row">
                <label className="field">
                  Plan
                  <select
                    value={paired ? "pair" : "one"}
                    onChange={(e) => setPaired(e.target.value === "pair")}
                  >
                    <option value="one">One team</option>
                    <option value="pair">Abyss · both halves</option>
                  </select>
                </label>
                {[first, ...(paired ? [second] : [])].map((r, i) => (
                  <label className="field" key={i}>
                    {i ? "Second half" : "First team"}
                    <select
                      value={r}
                      onChange={(e) =>
                        (i ? setSecond : setFirst)(e.target.value)
                      }
                    >
                      <option value="">Hybrid · prefer Vaporize</option>
                      {Object.keys(reactions).map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {paired && (
                <div className="stack">
                  <label className="field">
                    Server
                    <select
                      value={offset}
                      onChange={(e) => setOffset(Number(e.target.value))}
                    >
                      <option value={8}>Asia / TW, HK, MO</option>
                      <option value={1}>Europe</option>
                      <option value={-5}>America</option>
                    </select>
                  </label>
                  <h3>
                    Floor 12 · {current ? "In date" : "Historical only"} ·{" "}
                    {feed.cycle.start} – {feed.cycle.end}
                  </h3>
                  <a href={source} target="_blank" rel="noreferrer">
                    GI-Rec ·{" "}
                    {feed.fallback ? "bundled snapshot" : "community feed"} ↗
                  </a>
                  <div className="plan-grid">
                    {feed.cycle.halves.map((h, i) => (
                      <div key={i} className="plan-member">
                        <strong>
                          {i ? "Second" : "First"} half · {h.buff}
                        </strong>
                        {h.rooms.map((room, j) => (
                          <p key={j}>
                            12-{j + 1} · {room}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                  <p>
                    Two fixed teams for a continuous run.{" "}
                    {current && /Anemo/i.test(feed.cycle.halves[1].buff)
                      ? "Second-half Anemo earns a small fit bonus. "
                      : ""}
                    Listed elemental resistances of 40% or more reduce fit for
                    matching characters in an in-date cycle. Check mechanics
                    manually. HP, waves, shield phases and shared time are
                    unverified, so clear time and stars are unavailable.
                  </p>
                </div>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={sustain}
                  onChange={(e) => setSustain(e.target.checked)}
                />{" "}
                Require a healer or shielder
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={deep}
                  onChange={(e) => setDeep(e.target.checked)}
                />{" "}
                Deeper search · 25 finalists per search
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={damage}
                  onChange={(e) => setDamage(e.target.checked)}
                />{" "}
                Sort finalists by proposed estimated DPS{" "}
                {paired ? "(weaker half)" : ""}
              </label>
            </>
          )}
          <label>
            <input
              type="checkbox"
              checked={keepLocks}
              onChange={(e) => setLocks(e.target.checked)}
            />{" "}
            Keep scanner-locked gear in place
          </label>
          <label>
            <input
              type="checkbox"
              checked={allowDonors}
              onChange={(e) => setDonors(e.target.checked)}
            />{" "}
            Allow borrowing from characters outside these teams
          </label>
          <details>
            <summary>Protect equipped builds · {protect.length}</summary>
            <div className="input-row">
              {roster.imported.map((c) => (
                <label key={c.id}>
                  <input
                    type="checkbox"
                    checked={protect.includes(c.id)}
                    onChange={(e) =>
                      setProtect(
                        e.target.checked
                          ? [...protect, c.id]
                          : protect.filter((id) => id !== c.id),
                      )
                    }
                  />{" "}
                  {c.name}
                </label>
              ))}
            </div>
          </details>
        </fieldset>
        <button onClick={running ? reset : run}>
          {running
            ? "Cancel search"
            : paired
              ? "Find paired teams"
              : "Plan owned builds"}
        </button>
        <p role="status">{running ? "Searching owned builds…" : error}</p>
      </div>
      {selected && (
        <div className="stack panel">
          <h2>Recommended builds</h2>
          <p>
            {damage
              ? "Finalists ranked by estimated single-target damage."
              : "Based on equipped team fit."}{" "}
            Equipment matching uses role and set preferences, weapon stats and
            refinement. Search is approximate. Item numbers refer to this import
            only.
          </p>
          <div className="input-row">
            {plans!.map((p, i) => (
              <button
                key={i}
                aria-pressed={choice === i}
                className={i === choice ? "" : "quiet"}
                onClick={() => setChoice(i)}
              >
                Plan {i + 1}
                {fixed ? "" : " · " + p.score + " fit"}
              </button>
            ))}
          </div>
          {selected.halves.map((half, i) => (
            <Side key={choice + "-" + i} half={half} index={i} />
          ))}
          <Coach key={choice} plan={selected} />
          <button
            className="quiet"
            onClick={() =>
              saveJson("build-plan.json", {
                version: 1,
                selected,
                cycle: paired ? feed.cycle : undefined,
                protect,
                allowDonors,
                keepLocks,
              })
            }
          >
            Export plan with equipment details
          </button>
        </div>
      )}
    </div>
  );
}

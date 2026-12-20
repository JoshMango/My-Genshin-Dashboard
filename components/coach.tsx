"use client";
import { useState } from "react";
import type { Plans } from "@/lib/recommend/planner";
import { retrieve, planEvidence, guides } from "@/lib/advice";
export function Coach({ plan }: { plan: Plans[number] }) {
  const [query, ask] = useState("");
  const [consent, allow] = useState(false);
  const [reply, set] = useState("");
  const [sources, cite] = useState<string[]>([]);
  const [busy, wait] = useState(false);
  const evidence = planEvidence(plan);
  const local = retrieve(query);
  return (
    <section className="stack plan-member">
      <h3>Plan assistant</h3>
      <label className="field">
        Ask about this plan
        <input
          maxLength={400}
          value={query}
          disabled={busy}
          placeholder="How do I improve burst uptime?"
          onChange={(e) => {
            ask(e.target.value);
            set("");
            cite([]);
          }}
        />
      </label>
      {local.map((g) => (
        <p key={g.id}>
          {g.body}{" "}
          <a href={g.url} target="_blank" rel="noreferrer">
            Reference · {g.id} ↗
          </a>
        </p>
      ))}
      {query && !local.length && (
        <p>No local topic match. Try ER, Hyperbloom, swaps, DPS or Abyss.</p>
      )}
      <details>
        <summary>Review the summary shared with AI</summary>
        {evidence.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </details>
      <label>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => allow(e.target.checked)}
        />{" "}
        Share my question and this summary with OpenAI for a remote answer.
        Leave personal data out.
      </label>
      <button
        disabled={!query.trim() || !consent || busy}
        onClick={async () => {
          wait(true);
          set("");
          cite([]);
          try {
            const response = await fetch("/api/coach", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ query, evidence, consent: true }),
              signal: AbortSignal.timeout(35000),
            });
            if (!response.ok) throw Error();
            const answer = await response.json();
            set(answer.text);
            cite(answer.sources);
          } catch {
            set(
              "Remote answers unavailable. Local guidance and the optimizer still work.",
            );
          } finally {
            wait(false);
          }
        }}
      >
        {busy ? "Checking evidence…" : "Ask AI"}
      </button>
      <p role="status">{reply}</p>
      {guides
        .filter((g) => sources.includes(g[0]))
        .map((g) => (
          <a key={g[0]} href={g[3]} target="_blank" rel="noreferrer">
            {g[1]} ↗
          </a>
        ))}
    </section>
  );
}

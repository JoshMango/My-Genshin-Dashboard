"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { saveJson } from "@/lib/browser-state";
import { loadCatalog } from "@/lib/enka/catalog";
import { normalizeGood, parseGood } from "@/lib/good";
import { ActionIcon } from "./action-icon";
import { useDashboard } from "./dashboard-state";

export function InventoryImport() {
  const { good, importGood } = useDashboard();
  const [json, setJson] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<{
    data: NonNullable<typeof good>;
    result: ReturnType<typeof normalizeGood>;
  }>();

  async function submit(raw: string) {
    setNotice("");
    setBusy(true);
    setPreview(undefined);
    try {
      if (raw.length > 2_000_000)
        throw new Error("Choose a JSON file under 2 MB.");
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error("This file does not contain valid JSON.");
      }
      const good = parseGood(parsed);
      if (!good)
        throw new Error(
          "Choose a valid GOOD v1–v3 export from your scanner or Genshin Optimizer.",
        );
      const catalog = await loadCatalog();
      const result = normalizeGood(good, catalog);
      if (
        !result.characters.length &&
        !result.artifacts.length &&
        !result.inventory.length
      )
        throw Error(
          "No recognized characters or equipment. Check the scanner export and catalog.",
        );
      setPreview({ data: good, result });
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "The inventory could not be imported.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 2_000_000) {
      setNotice("Choose a JSON file under 2 MB.");
      return;
    }
    try {
      await submit(await file.text());
    } catch {
      setNotice("This browser could not read the file.");
    }
  }

  function paste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(json);
  }

  return (
    <div className="stack good-import">
      <div className="panel good-guide">
        <h3>What is a GOOD file?</h3>
        <p>
          It’s a JSON export of your Genshin characters, weapons, and artifacts.
          Import it to add characters outside your public showcase and use their
          builds in Team Discovery and Compare. The file stays in your browser.
        </p>
        <h3>How to get one</h3>
        <p>
          Use a compatible scanner such as{" "}
          <a
            href="https://github.com/Andrewthe13th/Inventory_Kamera#how-to-run-inventory-kamera"
            target="_blank"
            rel="noopener noreferrer"
            className="control-label"
          >
            Inventory Kamera <ActionIcon name="external" />
          </a>
          . Scan Characters, Weapons, and Artifacts, then open its export folder
          and select the exported file below.
        </p>
      </div>
      <label className="file-upload">
        <span className="control-label">
          <ActionIcon name="upload" /> Upload GOOD JSON
        </span>
        <input
          type="file"
          accept=".json,.good,application/json"
          onChange={upload}
          disabled={busy}
        />
      </label>
      <form onSubmit={paste} className="stack">
        <label className="field">
          <span className="control-label">
            <ActionIcon name="clipboard" /> Paste GOOD JSON
          </span>
          <textarea
            rows={4}
            value={json}
            maxLength={2_000_000}
            onChange={(event) => setJson(event.target.value)}
          />
        </label>
        <div className="input-row">
          <button disabled={busy || !json.trim()}>
            <ActionIcon name="upload" /> {busy ? "Importing…" : "Import JSON"}
          </button>
          {good && (
            <button
              type="button"
              className="quiet"
              onClick={() => saveJson("genshin-inventory.good.json", good)}
            >
              <ActionIcon name="download" /> Export GOOD
            </button>
          )}
        </div>
      </form>
      {good && (
        <p className="muted">
          {good.artifacts?.length ?? 0} artifacts · {good.weapons?.length ?? 0}{" "}
          weapons in the imported inventory
        </p>
      )}
      {preview && (
        <div className="panel stack">
          <h3>Review GOOD snapshot</h3>
          <p>
            {preview.result.characters.length} characters ·{" "}
            {preview.result.inventory.length} weapons ·{" "}
            {preview.result.artifacts.length} artifacts
          </p>
          <p>
            {preview.result.unmatched} unmatched characters ·{" "}
            {(preview.data.weapons?.length ?? 0) -
              preview.result.inventory.length}{" "}
            unknown weapons ·{" "}
            {preview.result.artifacts.filter((a) => !a.setId).length} unknown
            sets
          </p>
          {!preview.result.characters.length && (
            <p>Equipment only. This file cannot generate a roster.</p>
          )}
          {good && (
            <p>
              Replaces your previous GOOD import ({good.characters?.length ?? 0}{" "}
              characters). Export it first to keep a backup. Manual builds and
              UID data stay separate.
            </p>
          )}
          <div className="input-row">
            <button
              onClick={() => {
                if (importGood(preview.data, preview.result.characters)) {
                  setNotice(
                    "Imported GOOD snapshot. Reimport after in-game changes.",
                  );
                  setPreview(undefined);
                  setJson("");
                } else
                  setNotice(
                    "Browser storage unavailable or full. Previous data preserved.",
                  );
              }}
            >
              Confirm import
            </button>
            <button className="quiet" onClick={() => setPreview(undefined)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <p role="status">{notice}</p>
      {good && <a href="/teams?tab=plan">Plan builds &amp; Abyss teams →</a>}
      <button
        type="button"
        className="quiet"
        disabled={busy}
        onClick={async () => {
          try {
            const r = await fetch("/demo.good.json");
            if (!r.ok) throw Error();
            await submit(await r.text());
          } catch {
            setNotice("Demo file could not load.");
          }
        }}
      >
        Preview demo inventory
      </button>
      <a href="/demo.good.json" download>
        Download synthetic demo inventory
      </a>
    </div>
  );
}

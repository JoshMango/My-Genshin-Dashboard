export const source = "https://senjeyb.github.io/gi-rec/en/abyss/";
export const snapshot = {
  start: "2026-12-16",
  end: "2027-01-15",
  halves: [
    {
      buff: "Stellar Glimmer damage +75%",
      rooms: [
        "Chimeric Winged Lion · Lv. 95 · Electro / Anemo RES 50%",
        "Immortal Construct · Lv. 98 · Pyro RES 50%",
        "Battle-Hardened Chimeric Volkodlak Archer · Lv. 100 · Pyro RES −20%, Dendro / Cryo / Geo RES 40%",
      ],
    },
    {
      buff: "Active character Anemo damage +75%",
      rooms: [
        "The Open-Eyed · Lv. 95",
        "Battle-Hardened Glacial Wolf · Lv. 98 · Anemo RES 50%",
        "Primo Geovishap (Cryo) · Lv. 100 · Geo RES 50%, Physical RES 30%",
      ],
    },
  ],
};
export function active(
  cycle: typeof snapshot,
  offset: number,
  time = Date.now(),
) {
  const date = new Date(time + (offset - 4) * 3600000)
    .toISOString()
    .slice(0, 10);
  return date >= cycle.start && date <= cycle.end;
}
export function parseCycle(html: string) {
  const range = html.match(
    /<h2>Spiral Abyss, Floor 12 · (\d{4}-\d{2}-16) – (\d{4}-\d{2}-15)<\/h2>/,
  );
  if (!range) return;
  const days = (Date.parse(range[2]) - Date.parse(range[1])) / 86400000;
  if (!(days >= 27 && days <= 30)) return;
  const parts = html.split(/<h3>(?:First|Second) half<\/h3>/);
  if (parts.length !== 3) return;
  const clean = (s: string) =>
    s
      .replace(/<[^>]+>/g, " ")
      .replaceAll("&#x27;", "'")
      .replaceAll("&amp;", "&")
      .replace(/\s+/g, " ")
      .trim();
  const halves = parts.slice(1).map((section) => {
    const buff = clean(
      section.split("Ley Line Disorder:</b>")[1]?.split("</p>")[0] ?? "",
    );
    const rooms = Array.from(
      section.matchAll(
        /<section class="pg-room"><h4>Chamber 12-([123]) · Lv\. (\d+)<\/h4><ul class="pg-enemies">([\s\S]*?)<\/ul>/g,
      ),
      ([, room, level, list], i) => {
        const names = clean(list);
        return Number(room) === i + 1 && names.length && names.length < 1200
          ? names + " · Lv. " + level
          : "";
      },
    );
    return { buff, rooms };
  });
  if (
    halves.every(
      (h) =>
        h.buff &&
        h.buff.length < 600 &&
        h.rooms.length === 3 &&
        h.rooms.every(Boolean),
    )
  )
    return { start: range[1], end: range[2], halves };
}

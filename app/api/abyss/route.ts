import { source, snapshot, parseCycle } from "@/lib/abyss";
export async function GET() {
  let cycle;
  try {
    const r = await fetch(source, {
      signal: AbortSignal.timeout(5000),
      redirect: "error",
      next: { revalidate: 3600 },
    });
    if (r.ok) {
      const html = await r.text();
      if (html.length < 500000) cycle = parseCycle(html);
    }
  } catch {}
  return Response.json(
    { cycle: cycle ?? snapshot, fallback: !cycle },
    {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=300",
      },
    },
  );
}

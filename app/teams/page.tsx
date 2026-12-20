import type { Metadata } from "next";
import Link from "next/link";
import { TeamBuilder } from "@/components/team-builder";
import { TeamDiscovery } from "@/components/team-discovery";
import { Planner } from "@/components/planner";
export const metadata: Metadata = { title: "Teams" };
export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const discover = tab === "discover";
  const plan = tab === "plan";
  return (
    <>
      <nav aria-label="Team tools" className="input-row team-tabs">
        <Link
          href="/teams?tab=builder"
          className={discover || plan ? "button quiet" : "button"}
          aria-current={!discover && !plan ? "page" : undefined}
        >
          Builder
        </Link>
        <Link
          href="/teams?tab=discover"
          className={discover ? "button" : "button quiet"}
          aria-current={discover ? "page" : undefined}
        >
          Discover
        </Link>
        <Link
          href="/teams?tab=plan"
          className={plan ? "button" : "button quiet"}
          aria-current={plan ? "page" : undefined}
        >
          Builds &amp; Abyss
        </Link>
      </nav>
      {plan ? <Planner /> : discover ? <TeamDiscovery /> : <TeamBuilder />}
    </>
  );
}

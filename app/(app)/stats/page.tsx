import type { Metadata } from "next";
import { StatsView } from "@/components/stats-view";

export const metadata: Metadata = { title: "Stats" };

export default function Page() {
  return <StatsView />;
}

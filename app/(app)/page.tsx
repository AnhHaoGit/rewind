import type { Metadata } from "next";
import { LogView } from "@/components/log-view";

export const metadata: Metadata = { title: "Log" };

export default function Page() {
  return <LogView />;
}

"use client";

import { useRouter } from "next/navigation";
import { CreateScreen } from "@popshorts/ui";
import { costCredits } from "../lib/sample";

export function CreateClient() {
  const router = useRouter();
  // Sample data: nothing is made. Go on to the sample progress screen.
  return <CreateScreen costCredits={costCredits} onCreate={() => router.push("/making")} />;
}

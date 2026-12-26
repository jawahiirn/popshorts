"use server";

import { revalidatePath } from "next/cache";
import { deleteVideoFor } from "@popshorts/db";
import { getDb } from "../lib/db";
import { requireUser } from "../lib/session";

// Server actions are public endpoints: each one checks the session and the owner itself.

export async function deleteVideo(id: string): Promise<{ deleted: boolean }> {
  const user = await requireUser();
  const deleted = await deleteVideoFor(getDb(), user.id, id);
  revalidatePath("/library");
  return { deleted };
}

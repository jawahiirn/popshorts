import { editCredits, estimateCostUsd, estimateEditCostUsd, videoCredits } from "@popshorts/core";
import type { Limits, Seconds } from "@popshorts/core";
import { creditLedger, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { and, eq, gte, lt, sql } from "drizzle-orm";

/** A limit stopped the request. The message is written for the person who pressed the button. */
export class LimitReached extends Error {}

/** Who is paying. `unlimited` skips the credit balance only; the hourly limit and daily cap still apply. */
export interface Spender {
  limits: Limits;
  /** Whether this account gets the real, paid providers. */
  real: boolean;
  unlimited: boolean;
  now?: Date;
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** One ledger writer at a time, so two requests at once cannot both spend the last credits. */
const lock = (tx: Tx) => tx.execute(sql`select pg_advisory_xact_lock(727101)`);

const sum = (column: typeof creditLedger.amount | typeof creditLedger.costUsd) => sql<number>`coalesce(sum(${column}), 0)`.mapWith(Number);

export async function creditBalance(db: Db | Tx, userId: string, limits: Limits): Promise<number> {
  const [row] = await db.select({ total: sum(creditLedger.amount) }).from(creditLedger).where(eq(creditLedger.userId, userId));
  return limits.freeCredits + row.total;
}

interface Charge {
  reason: "video" | "edit";
  price: number;
  cost: number;
}

/** Records one charge, or throws LimitReached. */
async function take(tx: Tx, userId: string, videoId: string, who: Spender, { reason, price, cost }: Charge): Promise<void> {
  await lock(tx);
  const now = who.now ?? new Date();

  const [hour] = await tx
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(creditLedger)
    .where(and(eq(creditLedger.userId, userId), eq(creditLedger.reason, reason), lt(creditLedger.amount, 0), gte(creditLedger.createdAt, new Date(now.getTime() - 3_600_000))));
  if (hour.n >= (reason === "video" ? who.limits.videosPerHour : who.limits.editsPerHour)) {
    throw new LimitReached(`You have ${reason === "video" ? "started" : "made"} ${hour.n} ${reason === "video" ? "videos" : "changes"} in the last hour, which is the limit. Try again later.`);
  }

  if (!who.unlimited) {
    const left = await creditBalance(tx, userId, who.limits);
    if (left < price) throw new LimitReached(`This ${reason === "video" ? "video" : "change"} needs ${price} ${price === 1 ? "credit" : "credits"} and you have ${Math.max(0, left)}.`);
  }

  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [day] = await tx.select({ total: sum(creditLedger.costUsd) }).from(creditLedger).where(gte(creditLedger.createdAt, today));
  if (day.total + cost > who.limits.dailyCapUsd + 1e-6) {
    throw new LimitReached("PopShorts has reached its spending limit for today. Nothing was charged. Try again tomorrow.");
  }

  await tx.insert(creditLedger).values({ userId, videoId, reason, amount: -price, costUsd: cost, createdAt: now });
}

/** Takes the credits for one run of a video, or throws LimitReached. Call inside the transaction that starts it. */
export async function reserve(tx: Tx, userId: string, videoId: string, seconds: Seconds, who: Spender): Promise<void> {
  await take(tx, userId, videoId, who, { reason: "video", price: videoCredits[seconds], cost: estimateCostUsd(seconds, who.real) });
}

/** The same for one scene change. Returns the credits taken. */
export async function reserveEdit(tx: Tx, userId: string, videoId: string, who: Spender): Promise<number> {
  await take(tx, userId, videoId, who, { reason: "edit", price: editCredits, cost: estimateEditCostUsd(who.real) });
  return editCredits;
}

/** Credits this video currently holds (0 when never charged or already given back). */
export async function heldFor(tx: Tx, videoId: string): Promise<number> {
  const [row] = await tx.select({ total: sum(creditLedger.amount) }).from(creditLedger).where(eq(creditLedger.videoId, videoId));
  return -row.total;
}

/** Gives the credits back if the video has failed. Safe to call any number of times. */
export async function settle(db: Db | Tx, videoId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lock(tx);
    const [video] = await tx.select({ status: videos.status, ownerId: videos.ownerId }).from(videos).where(eq(videos.id, videoId));
    if (video?.status !== "failed") return;
    const held = await heldFor(tx, videoId);
    if (held > 0) await tx.insert(creditLedger).values({ userId: video.ownerId, videoId, amount: held });
  });
}

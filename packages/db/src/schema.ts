import { boolean, index, integer, jsonb, pgTable, real, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import type { CaptionWord, StepKind, StepStatus, VideoStatus } from "@popshorts/core";

/** A scene change that is being made: enough to put the finished video back if it does not work. */
export interface SceneEdit {
  id: string;
  scene: number;
  /** Credits taken for it, given back if it fails. */
  charged: number;
  before: {
    line: string;
    imagePrompt: string | null;
    imageKey: string | null;
    imageMime: string | null;
    audioKey: string | null;
    seconds: number | null;
    words: CaptionWord[] | null;
  };
}

// Better Auth's tables (default names and columns).
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// PopShorts' tables.
export const videos = pgTable(
  "videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    topic: text("topic").notNull(),
    kind: text("kind").notNull(),
    style: text("style").notNull(),
    seconds: integer("seconds").notNull(),
    voice: text("voice").notNull().default("default"),
    language: text("language").notNull().default("en"),
    captions: text("captions").notNull().default("boxes"),
    music: text("music").notNull().default("none"),
    status: text("status").$type<VideoStatus>().notNull().default("making"),
    runId: text("run_id"),
    /** Key of the finished MP4 in storage. */
    outputKey: text("output_key"),
    edit: jsonb("edit").$type<SceneEdit>(),
    /** Why the last scene change did not happen; cleared by the next one. */
    editError: text("edit_error"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("videos_owner_idx").on(t.ownerId, t.createdAt)],
);

export const scenes = pgTable(
  "scenes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    videoId: uuid("video_id").notNull().references(() => videos.id, { onDelete: "cascade" }),
    index: integer("index").notNull(), // 1-based
    line: text("line").notNull(),
    imagePrompt: text("image_prompt"),
    imageKey: text("image_key"),
    imageMime: text("image_mime"),
    audioKey: text("audio_key"),
    seconds: real("seconds"),
    words: jsonb("words").$type<CaptionWord[]>(),
  },
  (t) => [unique("scenes_video_index").on(t.videoId, t.index)],
);

export const steps = pgTable(
  "steps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    videoId: uuid("video_id").notNull().references(() => videos.id, { onDelete: "cascade" }),
    kind: text("kind").$type<StepKind>().notNull(),
    /** 1-based scene number; null for script and render. */
    scene: integer("scene"),
    status: text("status").$type<StepStatus>().notNull().default("waiting"),
    attempts: integer("attempts").notNull().default(0),
    provider: text("provider"),
    model: text("model"),
    errorClass: text("error_class"),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at"),
    finishedAt: timestamp("finished_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [unique("steps_video_kind_scene").on(t.videoId, t.kind, t.scene).nullsNotDistinct()],
);

/**
 * Credits taken (negative) and given back (positive). videoId has no foreign key on purpose: the row
 * stays when a video is deleted, so deleting cannot win back credits or room under the daily cap.
 */
export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    videoId: uuid("video_id").notNull(),
    amount: integer("amount").notNull(),
    /** What it was for: a new video (or its retry), or a change to one scene. Each has its own hourly limit. */
    reason: text("reason").$type<"video" | "edit">().notNull().default("video"),
    /** Estimated spend in US dollars; only on rows that take credits. */
    costUsd: real("cost_usd").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("credit_ledger_user_idx").on(t.userId, t.createdAt), index("credit_ledger_video_idx").on(t.videoId)],
);

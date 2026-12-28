import { logger, schedules } from "@trigger.dev/sdk";
import { createPool } from "@popshorts/db";
import { dump } from "@popshorts/db/backup";
import { r2Storage } from "@popshorts/storage";

/** Weekly: the database as JSON in the private bucket. Eight slots take turns, so eight weeks are kept. */
export const backup = schedules.task({
  id: "backup",
  cron: "0 5 * * 0",
  run: async () => {
    const pool = createPool();
    try {
      const data = await dump((text, params) => pool.query(text, params as unknown[]));
      const week = Math.floor(Date.now() / (7 * 86_400_000));
      const key = `backups/slot-${week % 8}.json`;
      await r2Storage().put(key, new TextEncoder().encode(JSON.stringify(data)), "application/json");
      const rows = Object.fromEntries(Object.entries(data.tables).map(([t, r]) => [t, r.length]));
      logger.log("backup saved", { key, rows });
      return { key, rows };
    } finally {
      await pool.end();
    }
  },
});

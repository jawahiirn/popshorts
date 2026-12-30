// A backup is every row a restore needs, as JSON. Sign-in sessions and one-time codes are left out, and
// the Google and GitHub tokens are blanked: people simply sign in again after a restore.
// `query(text, params)` is anything that answers like node-postgres: Neon's pool or PGlite.

/** In an order that satisfies the foreign keys. */
export const tables = ["user", "account", "videos", "scenes", "steps", "credit_ledger"];
const blanked = { account: ["access_token", "refresh_token", "id_token", "password"] };

export async function dump(query) {
  const data = { takenAt: new Date().toISOString(), tables: {} };
  for (const t of tables) {
    const { rows } = await query(`select row_to_json(t) as row from "${t}" t`);
    data.tables[t] = rows.map(({ row }) => {
      for (const column of blanked[t] ?? []) row[column] = null;
      return row;
    });
  }
  return data;
}

/** Loads a backup into an empty database that already has the tables. Refuses to mix with existing rows. */
export async function load(query, data) {
  for (const t of tables) {
    const { rows } = await query(`select count(*)::int as n from "${t}"`);
    if (rows[0].n > 0) throw new Error(`The table "${t}" is not empty; restore only into a new database`);
  }
  const counts = {};
  for (const t of tables) {
    for (const row of data.tables[t] ?? []) {
      // Only the columns the backup has, so an older one gets the defaults for columns added since.
      const columns = Object.keys(row).map((c) => `"${c.replaceAll('"', "")}"`).join(", ");
      await query(`insert into "${t}" (${columns}) select ${columns} from json_populate_record(null::"${t}", $1::json)`, [JSON.stringify(row)]);
    }
    const { rows } = await query(`select count(*)::int as n from "${t}"`);
    counts[t] = rows[0].n;
  }
  return counts;
}

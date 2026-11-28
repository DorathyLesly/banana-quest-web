import { pbkdf2Sync, randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

// Local browser and gameplay checks seed isolated legacy accounts directly.
export function seedTestPlayer(username, password) {
  if (!/^(mfatest_|coincheck_|visual_)\d+$/.test(username)) throw new Error("Invalid test username");
  const directory = ".wrangler/state/v3/d1/miniflare-D1DatabaseObject";
  for (const file of readdirSync(directory)) {
    if (!file.endsWith(".sqlite")) continue;
    const db = new DatabaseSync(join(directory, file));
    try {
      if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='players'").get()) continue;
      db.exec("PRAGMA busy_timeout = 15000");
      const salt = randomBytes(32).toString("hex");
      const digest = pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex");
      db.prepare("INSERT INTO players(username,display_name,salt,password_hash) VALUES(?,?,?,?)")
        .run(username, username, salt, digest);
      return;
    } finally {
      db.close();
    }
  }
  throw new Error("Local test account database not found");
}
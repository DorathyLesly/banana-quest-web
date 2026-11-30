import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
export const players = sqliteTable("players", { username: text("username").primaryKey(), displayName: text("display_name").notNull(), salt: text("salt").notNull(), passwordHash: text("password_hash").notNull(), best: integer("best").notNull().default(0), coins: integer("coins").notNull().default(0), games: integer("games").notNull().default(0), failures: integer("failures").notNull().default(0), lockedUntil: integer("locked_until").notNull().default(0), email: text("email"), oauthProvider: text("oauth_provider"), oauthId: text("oauth_id"), avatar: text("avatar"), mfaSecret: text("mfa_secret"), mfaEnabled: integer("mfa_enabled").notNull().default(0), mfaBackupCodes: text("mfa_backup_codes"), mfaLastStep: integer("mfa_last_step").notNull().default(-1) }, table=>[uniqueIndex("players_provider_identity").on(table.oauthProvider,table.oauthId)]);
export const sessions = sqliteTable("sessions", { token: text("token").primaryKey(), username: text("username").notNull().references(()=>players.username), expires: integer("expires").notNull(), game: text("game"), revision: integer("revision").notNull().default(0) });

export const guestSessions = sqliteTable("guest_sessions", {
  token: text("token").primaryKey(),
  expires: integer("expires").notNull(),
  game: text("game"),
  revision: integer("revision").notNull().default(0),
}, table => [index("guest_sessions_expires").on(table.expires)]);

export const gameEvents = sqliteTable("game_events", { id: text("id").primaryKey(), username: text("username").notNull().references(()=>players.username), coins: integer("coins").notNull().default(0) });

export const oauthStates = sqliteTable("oauth_states", { token: text("token").primaryKey(), state: text("state").notNull(), provider: text("provider").notNull(), verifier: text("verifier").notNull(), expires: integer("expires").notNull() });

export const authChallenges = sqliteTable("auth_challenges", { token:text("token").primaryKey(), username:text("username").notNull().references(()=>players.username), expires:integer("expires").notNull(), attempts:integer("attempts").notNull().default(0) });
export const mfaSetups = sqliteTable("mfa_setups", { token:text("token").primaryKey(), username:text("username").notNull().references(()=>players.username), secret:text("secret").notNull(), expires:integer("expires").notNull(), attempts:integer("attempts").notNull().default(0) });

export const emailRegistrations = sqliteTable("email_registrations", {
  email: text("email").primaryKey(),
  challengeHash: text("challenge_hash").notNull(),
  codeHash: text("code_hash").notNull(),
  expires: integer("expires").notNull(),
  attempts: integer("attempts").notNull().default(0),
});

export const passwordResets = sqliteTable("password_resets", {
  emailHash: text("email_hash").primaryKey(),
  username: text("username").references(() => players.username),
  challengeHash: text("challenge_hash").notNull(),
  codeHash: text("code_hash").notNull(),
  expires: integer("expires").notNull(),
  attempts: integer("attempts").notNull().default(0),
}, table => [index("password_resets_expires").on(table.expires)]);

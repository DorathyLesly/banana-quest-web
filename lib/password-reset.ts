import { env } from "cloudflare:workers";
import { equal, hash, password, random } from "./auth";
import { isRegistrationEmail, sendAuthEmail } from "./email-registration";

const lifetime = 10 * 60 * 1000;
const cooldown = 60 * 1000;
const maxAttempts = 5;

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function resetPasswordByEmail(action: string, body: Record<string, unknown>, db: D1Database) {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isRegistrationEmail(email)) return json({ error: "Enter a valid email address." }, 400);
  const emailHash = await hash(email);

  if (action === "request-password-reset") {
    const { AUTH_EMAIL_API_KEY: apiKey, AUTH_EMAIL_FROM: from } = env;
    if (!apiKey || !from) return json({ error: "Password reset email is unavailable right now. Try again later." }, 503);

    const accounts = await db.prepare("SELECT username FROM players WHERE email=? AND password_hash<>'' AND oauth_provider IS NULL LIMIT 2")
      .bind(email).all<{ username: string }>();
    const username = accounts.results.length === 1 ? accounts.results[0].username : null;
    const challenge = random();
    const code = random().slice(0, 8).toUpperCase();
    const [challengeHash, codeHash] = await Promise.all([hash(challenge), hash(challenge + code)]);
    const now = Date.now();
    const [, reservation] = await db.batch([
      db.prepare("DELETE FROM password_resets WHERE expires<=?").bind(now),
      db.prepare(`INSERT INTO password_resets(email_hash,username,challenge_hash,code_hash,expires,attempts)
        VALUES(?,?,?,?,?,0) ON CONFLICT(email_hash) DO UPDATE SET username=excluded.username,
        challenge_hash=excluded.challenge_hash,code_hash=excluded.code_hash,expires=excluded.expires,attempts=0
        WHERE password_resets.expires<=?`).bind(emailHash, username, challengeHash, codeHash, now + lifetime, now + lifetime - cooldown),
    ]);
    if (!reservation.meta.changes) return json({ error: "Wait one minute before requesting another code." }, 429);

    if (username) {
      try {
        const response = await sendAuthEmail(apiKey, from, email, "Reset your Jungle Digits password",
          `Your Jungle Digits password reset code is ${code}. It expires in 10 minutes. If you did not request it, you can ignore this email.`);
        if (!response.ok) console.error("Password reset email delivery failed", response.status);
      } catch {
        console.error("Password reset email service is unreachable");
      }
    }
    return json({ challenge }, 202);
  }

  const challenge = typeof body.challenge === "string" ? body.challenge : "";
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const nextPassword = typeof body.password === "string" ? body.password : "";
  if (!/^[a-f0-9]{64}$/.test(challenge) || !/^[A-F0-9]{8}$/.test(code))
    return json({ error: "Enter the eight-character code from your email." }, 400);
  if (nextPassword.length < 6 || nextPassword.length > 128 || !/[a-z]/i.test(nextPassword) || !/[0-9]/.test(nextPassword))
    return json({ error: "Use 6 to 128 characters with at least one letter and one number." }, 400);

  const invalid = () => json({ error: "That code is invalid or expired. Try again or request a new code." }, 400);
  const [challengeHash, codeHash] = await Promise.all([hash(challenge), hash(challenge + code)]);
  const attempt = await db.prepare(`UPDATE password_resets SET attempts=attempts+1
    WHERE email_hash=? AND challenge_hash=? AND expires>? AND attempts<?
    RETURNING username,code_hash`).bind(emailHash, challengeHash, Date.now(), maxAttempts)
    .first<{ username: string | null; code_hash: string }>();
  if (!attempt?.username || !equal(attempt.code_hash, codeHash)) return invalid();

  const salt = random();
  const passwordHash = await password(nextPassword, salt);
  const username = attempt.username;
  // Only the transaction that writes this newly salted hash may revoke sessions and consume the code.
  const updatedPassword = "EXISTS (SELECT 1 FROM players WHERE username=? AND password_hash=?)";
  const [updated] = await db.batch([
    db.prepare(`UPDATE players SET salt=?,password_hash=?,failures=0,locked_until=0
      WHERE username=? AND email=? AND password_hash<>'' AND oauth_provider IS NULL
      AND EXISTS (SELECT 1 FROM password_resets WHERE email_hash=? AND username=? AND challenge_hash=?
        AND code_hash=? AND expires>?)`).bind(salt, passwordHash, username, email, emailHash, username, challengeHash, codeHash, Date.now()),
    db.prepare(`DELETE FROM sessions WHERE username=? AND ${updatedPassword}`).bind(username, username, passwordHash),
    db.prepare(`DELETE FROM auth_challenges WHERE username=? AND ${updatedPassword}`).bind(username, username, passwordHash),
    db.prepare(`DELETE FROM mfa_setups WHERE username=? AND ${updatedPassword}`).bind(username, username, passwordHash),
    db.prepare(`DELETE FROM password_resets WHERE email_hash=? AND challenge_hash=? AND ${updatedPassword}`)
      .bind(emailHash, challengeHash, username, passwordHash),
  ]);
  return updated.meta.changes ? json({ ok: true }) : invalid();
}

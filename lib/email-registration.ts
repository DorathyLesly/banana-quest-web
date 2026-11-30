import { env } from "cloudflare:workers";
import { hash, password, random } from "./auth";

const codeLifetime = 10 * 60 * 1000;
const resendDelay = 60 * 1000;
const maxAttempts = 5;

export function isRegistrationEmail(value: string) {
  return value.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(value);
}

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
}

export function sendAuthEmail(apiKey: string, from: string, email: string, subject: string, text: string) {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [email], subject, text }),
    signal: AbortSignal.timeout(10000),
  });
}

async function deliveryError(response: Response, from: string) {
  const details = await response.json().catch(() => null) as { name?: string } | null;
  switch (details?.name) {
    case "daily_quota_exceeded":
    case "monthly_quota_exceeded":
      return "Email verification has reached its sending limit. Try again later.";
    case "rate_limit_exceeded":
      return "Too many verification emails are being sent right now. Try again in a minute.";
    case "invalid_permission":
    case "restricted_api_key":
    case "suspended_api_key":
    case "missing_api_key":
      return "Resend rejected the game's sending key. Check that the key is active and has Sending access.";
  }
  if (response.status === 401) {
    return "Resend rejected the game's sending key. Check that the key is active and has Sending access.";
  }
  if (response.status === 403 && details?.name === "validation_error") {
    return /@resend\.dev(?:>|$)/i.test(from.trim())
      ? "The Resend test sender can only send codes to your Resend account email. Use that address or configure a verified sending domain."
      : "Resend rejected the sender. Check that the domain in AUTH_EMAIL_FROM is verified in Resend.";
  }
  return "We couldn't send the verification email. Please try again.";
}

export async function registerByEmail(action: string, body: Record<string, unknown>, db: D1Database) {
  const email = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!isRegistrationEmail(email)) return json({ error: "Enter a valid email address." }, 400);

  if (action === "register") {
    const apiKey = env.AUTH_EMAIL_API_KEY;
    const from = env.AUTH_EMAIL_FROM;
    if (!apiKey || !from) return json({ error: "Email verification is unavailable right now. Please try again later." }, 503);

    // Return the same response for existing accounts without sending them a code.
    const challenge = random();
    if (await db.prepare("SELECT 1 FROM players WHERE username=?").bind(email).first()) {
      return json({ challenge }, 202);
    }

    const now = Date.now();
    const expires = now + codeLifetime;
    const code = random().slice(0, 8).toUpperCase();
    const challengeHash = await hash(challenge);
    const digest = await hash(challenge + code);
    const [, reservation] = await db.batch([
      db.prepare("DELETE FROM email_registrations WHERE expires<=?").bind(now),
      db.prepare(`INSERT INTO email_registrations(email,challenge_hash,code_hash,expires,attempts)
        VALUES(?,?,?,?,0) ON CONFLICT(email) DO UPDATE SET challenge_hash=excluded.challenge_hash,
        code_hash=excluded.code_hash, expires=excluded.expires, attempts=0
        WHERE email_registrations.expires<=?`).bind(email, challengeHash, digest, expires, expires - resendDelay),
    ]);
    if (!reservation.meta.changes) return json({ error: "Wait one minute before requesting another code." }, 429);

    let failure: string | undefined;
    try {
      const response = await sendAuthEmail(apiKey, from, email, "Verify your Jungle Digits email",
        `Your Jungle Digits verification code is ${code}. It expires in 10 minutes. If you did not request it, you can ignore this email.`);
      if (!response.ok) failure = await deliveryError(response, from);
    } catch {
      failure = "We couldn't reach the email service. Please try again.";
    }
    if (failure) {
      await db.prepare("DELETE FROM email_registrations WHERE email=? AND challenge_hash=?").bind(email, challengeHash).run();
      return json({ error: failure }, 503);
    }

    return json({ challenge }, 202);
  }

  const challenge = typeof body.challenge === "string" ? body.challenge : "";
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const pass = typeof body.password === "string" ? body.password : "";
  if (!/^[a-f0-9]{64}$/.test(challenge) || !/^[A-F0-9]{8}$/.test(code)) {
    return json({ error: "Enter the eight-character code from your email." }, 400);
  }
  if (pass.length < 6 || pass.length > 128 || !/[a-z]/i.test(pass) || !/[0-9]/.test(pass)) {
    return json({ error: "Use 6–128 characters with at least one letter and one number." }, 400);
  }

  const challengeHash = await hash(challenge);
  const digest = await hash(challenge + code);
  const now = Date.now();
  const attempt = await db.prepare(`UPDATE email_registrations SET attempts=attempts+1
    WHERE email=? AND challenge_hash=? AND expires>? AND attempts<?
    RETURNING code_hash`).bind(email, challengeHash, now, maxAttempts).first<{ code_hash: string }>();

  const invalid = () => json({ error: "That code is invalid or expired. Try again or request a new code." }, 400);
  if (!attempt || attempt.code_hash !== digest) return invalid();

  const salt = random();
  const passwordHash = await password(pass, salt);
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO players(username,display_name,salt,password_hash,email)
      SELECT email,?,?,?,email FROM email_registrations
      WHERE email=? AND challenge_hash=? AND code_hash=? AND expires>?
      ON CONFLICT(username) DO NOTHING`).bind(email.split("@")[0].slice(0, 20), salt, passwordHash, email, challengeHash, digest, Date.now()),
    db.prepare("DELETE FROM email_registrations WHERE email=? AND challenge_hash=? AND changes()=1").bind(email, challengeHash),
  ]);
  return insert.meta.changes ? json({ ok: true }, 201) : invalid();
}
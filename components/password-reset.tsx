"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole } from "lucide-react";

type Props = {
  initialEmail: string;
  onCancel: () => void;
  onComplete: (email: string) => void;
};

export function PasswordReset({ initialEmail, onCancel, onComplete }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [challenge, setChallenge] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!challenge) {
      await sendCode();
      return;
    }
    const password = data.get("password");
    if (password !== data.get("confirm")) {
      setError("The passwords must match.");
      return;
    }
    await run("reset-password", { email, challenge, code: data.get("code"), password }, () => onComplete(email));
  }

  async function sendCode() {
    const normalized = email.trim().toLowerCase();
    await run("request-password-reset", { email: normalized }, result => {
      if (!result.challenge) throw Error("The reset code could not be requested. Try again.");
      setEmail(normalized);
      setChallenge(result.challenge);
      setMessage("If this email belongs to a password account, a reset code was sent. Check your inbox and spam folder.");
    });
  }

  async function run(action: string, data: Record<string, unknown>, onSuccess: (result: { challenge?: string }) => void) {
    if (sending) return;
    setSending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json() as { challenge?: string; error?: string };
      if (!response.ok) throw Error(result.error || "Something went wrong. Try again.");
      onSuccess(result);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.");
    } finally {
      setSending(false);
    }
  }

  return <div className="auth-card">
    <div className="card-sprout"><LockKeyhole size={23} aria-hidden="true"/></div>
    <h2>Reset password</h2>
    <form key={challenge} onSubmit={submit}>
      <label>Email address<input type="email" name="email" autoComplete="email" maxLength={254} value={email}
        onChange={event => setEmail(event.currentTarget.value)} readOnly={!!challenge} required disabled={sending}/></label>
      {challenge && <>
        <label>Reset code<input name="code" autoComplete="one-time-code" pattern="[A-Fa-f0-9]{8}" maxLength={8} required disabled={sending}/></label>
        <label>New password<input type="password" name="password" autoComplete="new-password" minLength={6} maxLength={128} required disabled={sending}/></label>
        <label>Confirm new password<input type="password" name="confirm" autoComplete="new-password" minLength={6} maxLength={128} required disabled={sending}/></label>
        <p className="field-hint">Use at least six characters with a letter and a number.</p>
      </>}
      {message && <p className="field-hint" role="status">{message}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      <button className="primary full" disabled={sending}>{sending ? "Please wait..." : challenge ? "Reset password" : "Send reset code"}</button>
    </form>
    {challenge && <p className="auth-switch">
      <button type="button" disabled={sending} onClick={sendCode}>Resend code</button>{" / "}
      <button type="button" disabled={sending} onClick={() => {setChallenge("");setError("");setMessage("")}}>Change email</button>
    </p>}
    <p className="auth-switch"><button type="button" disabled={sending} onClick={onCancel}>Back to login</button></p>
  </div>;
}

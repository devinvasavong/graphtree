"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";

async function call(method: "POST" | "PUT", body: object): Promise<string | null> {
  try {
    const response = await fetch("/api/auth", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return response.ok ? null : ((await response.json().catch(() => null))?.error ?? "Something failed. Try again.");
  } catch {
    return "Unable to connect. Check your connection and try again.";
  }
}

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState("");
  /** The address a code was sent to. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The board sets the theme once it loads; match the last choice before then.
    try {
      document.documentElement.dataset.theme = localStorage.getItem("graph-tree:theme") === "light" ? "light" : "dark";
    } catch {}
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const field = event.currentTarget.elements[0] as HTMLInputElement;
    setBusy(true);
    setError(null);
    const problem = sentTo
      ? await call("PUT", { email: sentTo, code: field.value })
      : await call("POST", { email });
    setBusy(false);
    if (problem) {
      setError(problem);
      field.focus();
    } else if (sentTo) onSignedIn();
    else setSentTo(email.trim());
  };

  const described = error ? "signin-error" : undefined;
  return (
    <main className="signin">
      <Image className="logo logo-dark" src="/logo-white.png" alt="Graph Tree" width={128} height={22} loading="eager" />
      <Image className="logo logo-light" src="/logo.png" alt="Graph Tree" width={128} height={22} loading="eager" />
      <h1>{sentTo ? "Check your email" : "Sign in"}</h1>
      <p className="subtle" role="status">
        {sentTo ? `Enter the 6-digit code sent to ${sentTo}.` : "We’ll email you a code. New here? This creates your account."}
      </p>
      <form onSubmit={submit} noValidate>
        {sentTo ? (
          <label key="code">
            Code
            <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus aria-invalid={!!error} aria-describedby={described} />
          </label>
        ) : (
          <label key="email">
            Email
            <input name="email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby={described} />
          </label>
        )}
        {error && <p id="signin-error" className="error" role="alert">{error}</p>}
        <button type="submit" className="button-primary" aria-disabled={busy}>
          {busy ? (sentTo ? "Signing in…" : "Sending…") : sentTo ? "Sign in" : "Email me a code"}
        </button>
      </form>
      {sentTo && (
        <button type="button" className="button-subtle" onClick={() => { setSentTo(null); setError(null); }}>
          Use a different email or resend
        </button>
      )}
    </main>
  );
}

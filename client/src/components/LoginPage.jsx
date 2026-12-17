import { useState } from "react";
import { apiRequest } from "../services/api.js";

export default function LoginPage({ onLogin, sessionMessage = "" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await apiRequest("/auth/login", {
        method: "POST",
        body: { email, password }
      });
      onLogin(result.data.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <a className="brand login-brand" href="/" aria-label="FleetTrack">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FleetTrack</span>
        </a>
        <p className="eyebrow">Fleet operations</p>
        <h1>Welcome back</h1>
        <p className="login-copy">Sign in to continue to your fleet workspace.</p>
        <form className="login-form" onSubmit={handleSubmit}>
          {sessionMessage && <p className="notice notice-info" role="status">{sessionMessage}</p>}
          <label>
            Email address
            <input
              autoComplete="username"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary login-submit" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className="login-footnote">Access is limited to your fleet administrator.</p>
      </section>
    </main>
  );
}

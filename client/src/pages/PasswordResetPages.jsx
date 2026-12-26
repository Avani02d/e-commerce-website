import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authApi } from "../services/api";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page auth-page">
      <p className="eyebrow">Account recovery</p>
      <h1>Reset your password.</h1>
      <p className="lede">Enter your email address. If an account exists and email delivery is enabled, we will queue a single-use reset link.</p>
      <form onSubmit={submit}>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {message && <p className="success-message">{message}</p>}
        {error && <p className="form-error">{error}</p>}
        <button className="button" type="submit" disabled={saving}>
          {saving ? "Requesting…" : "Request reset link"} <span>→</span>
        </button>
      </form>
      <Link className="text-button" to="/account">← Back to sign in</Link>
    </main>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const res = await authApi.resetPassword(token.trim(), password);
      setMessage(res.message);
      setPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page auth-page">
      <p className="eyebrow">Account recovery</p>
      <h1>Choose a new password.</h1>
      <form onSubmit={submit}>
        {!params.get("token") && (
          <label>
            Reset token
            <input value={token} onChange={(e) => setToken(e.target.value)} required />
          </label>
        )}
        <label>
          New password
          <input
            type="password"
            minLength="8"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {message && <p className="success-message">{message}</p>}
        {error && <p className="form-error">{error}</p>}
        <button className="button" type="submit" disabled={saving}>
          {saving ? "Updating…" : "Update password"} <span>→</span>
        </button>
      </form>
      <Link className="text-button" to="/account">← Back to sign in</Link>
    </main>
  );
}

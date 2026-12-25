import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authenticate } from "../services/api";

export function LoginPage({ onLogin, onDemo }: { onLogin: () => void; onDemo: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authenticate(email, password, false);
      onLogin();
      navigate("/dashboard", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand-mark" aria-hidden="true">D</div>
        <p className="eyebrow">DOCUMIND AI</p>
        <h1>Entrar na sua conta</h1>
        <p className="muted">Acesse seu espaço de documentos com segurança.</p>
        <label htmlFor="login-email">E-mail</label>
        <input
          autoComplete="email"
          id="login-email"
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          required
          type="email"
          value={email}
        />
        <label htmlFor="login-password">Senha</label>
        <input
          autoComplete="current-password"
          id="login-password"
          name="password"
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
        <p><Link to="/forgot-password">Esqueci minha senha</Link></p>
        {error && <p className="error-message" role="alert">{error}</p>}
        <button className="primary-button full-width" disabled={busy} type="submit">
          {busy ? "Aguarde..." : "Entrar"}
        </button>
        <button className="demo-button full-width" disabled={busy} onClick={onDemo} type="button">
          Explorar demonstração
        </button>
        <p className="demo-note">Sem cadastro. Use dados fictícios; nada será enviado ou salvo na sua conta.</p>
        <p>Não tem uma conta? <Link to="/register">Cadastre-se</Link></p>
      </form>
    </main>
  );
}

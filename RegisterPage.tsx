import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authenticate } from "../services/api";

export function RegisterPage({ onRegister }: { onRegister: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmation) {
      setError("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await authenticate(email, password, true, name);
      onRegister();
      navigate("/dashboard", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível criar a conta.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand-mark" aria-hidden="true">D</div>
        <p className="eyebrow">DOCUMIND AI</p>
        <h1>Criar conta</h1>
        <p className="muted">Preencha seus dados para começar.</p>
        <label htmlFor="register-name">Nome</label>
        <input autoComplete="name" id="register-name" name="name" onChange={(event) => setName(event.target.value)} required type="text" value={name} />
        <label htmlFor="register-email">E-mail</label>
        <input autoComplete="email" id="register-email" name="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
        <label htmlFor="register-password">Senha</label>
        <input autoComplete="new-password" id="register-password" minLength={8} name="password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
        <label htmlFor="register-confirm-password">Confirme a senha</label>
        <input autoComplete="new-password" id="register-confirm-password" minLength={8} name="confirm-password" onChange={(event) => setConfirmation(event.target.value)} required type="password" value={confirmation} />
        {error && <p className="error-message" role="alert">{error}</p>}
        <button className="primary-button full-width" disabled={busy} type="submit">
          {busy ? "Criando conta..." : "Criar conta"}
        </button>
        <p>Já tem uma conta? <Link to="/login">Voltar ao login</Link></p>
      </form>
    </main>
  );
}

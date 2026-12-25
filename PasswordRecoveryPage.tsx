import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../services/api";

export function PasswordRecoveryPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api.requestPasswordReset(email);
      setMessage(result.message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível solicitar a redefinição.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    if (newPassword !== confirmation) {
      setError("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.resetPassword(token, newPassword);
      setMessage("Senha redefinida. Você já pode entrar com a nova senha.");
      setNewPassword("");
      setConfirmation("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível redefinir a senha.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">DOCUMIND AI</p>
        <h1>{token ? "Definir nova senha" : "Recuperar senha"}</h1>
        {token ? (
          <form onSubmit={submitReset}>
            <label htmlFor="reset-password">Nova senha</label>
            <input autoComplete="new-password" id="reset-password" minLength={8} onChange={(event) => setNewPassword(event.target.value)} required type="password" value={newPassword} />
            <label htmlFor="reset-password-confirmation">Confirme a nova senha</label>
            <input autoComplete="new-password" id="reset-password-confirmation" minLength={8} onChange={(event) => setConfirmation(event.target.value)} required type="password" value={confirmation} />
            <button className="primary-button full-width" disabled={busy} type="submit">
              {busy ? "Salvando..." : "Redefinir senha"}
            </button>
          </form>
        ) : (
          <>
            <p className="muted">Informe o e-mail associado à sua conta. Se ela existir, enviaremos um link para redefinir a senha.</p>
            <form onSubmit={submitRequest}>
              <label htmlFor="recovery-email">E-mail</label>
              <input autoComplete="email" id="recovery-email" name="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
              <button className="primary-button full-width" disabled={busy} type="submit">
                {busy ? "Enviando..." : "Enviar link de recuperação"}
              </button>
            </form>
          </>
        )}
        {error && <p className="error-message" role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <p><Link to="/login">Voltar ao login</Link></p>
      </section>
    </main>
  );
}

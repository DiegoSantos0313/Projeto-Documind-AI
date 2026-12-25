import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { PageLayout } from "../components/PageLayout";
import { api } from "../services/api";

export function SettingsPage({ onLogout }: { onLogout: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    api.profile()
      .then((profile) => {
        if (active) {
          setName(profile.name ?? "");
          setEmail(profile.email);
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar o perfil.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const profile = await api.updateProfile({ name, email });
      setName(profile.name ?? "");
      setEmail(profile.email);
      setMessage("Perfil atualizado.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar o perfil.");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Senha atualizada.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar a senha.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageLayout title="Configurações" section="SUA CONTA" onLogout={onLogout}>
      <section className="dashboard-content" aria-labelledby="settings-heading">
        <h2 id="settings-heading">Informações da conta</h2>
        {error && <p className="error-message" role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {loading ? <p role="status">Carregando perfil...</p> : (
          <>
            <form onSubmit={saveProfile}>
              <fieldset>
                <legend>Perfil</legend>
                <label htmlFor="settings-name">Nome</label>
                <input autoComplete="name" id="settings-name" maxLength={120} name="name" onChange={(event) => setName(event.target.value)} required type="text" value={name} />
                <label htmlFor="settings-email">E-mail</label>
                <input autoComplete="email" id="settings-email" name="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
                <button className="primary-button" disabled={busy} type="submit">Salvar alterações</button>
              </fieldset>
            </form>
            <form onSubmit={changePassword}>
              <fieldset>
                <legend>Segurança</legend>
                <label htmlFor="current-password">Senha atual</label>
                <input autoComplete="current-password" id="current-password" name="current-password" onChange={(event) => setCurrentPassword(event.target.value)} required type="password" value={currentPassword} />
                <label htmlFor="new-password">Nova senha</label>
                <input autoComplete="new-password" id="new-password" minLength={8} name="new-password" onChange={(event) => setNewPassword(event.target.value)} required type="password" value={newPassword} />
                <button disabled={busy} type="submit">Atualizar senha</button>
              </fieldset>
            </form>
          </>
        )}
        <button onClick={onLogout} type="button">Encerrar sessão</button>
      </section>
    </PageLayout>
  );
}

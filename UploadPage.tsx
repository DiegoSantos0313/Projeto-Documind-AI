import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { PageLayout } from "../components/PageLayout";
import { UploadArea } from "../components/UploadArea";
import { api } from "../services/api";
import { appPath, isDemoMode } from "../services/demo";

export function UploadPage({ onLogout }: { onLogout: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [statusByFile, setStatusByFile] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.length) {
      setStatus("Selecione ao menos um arquivo.");
      return;
    }
    setBusy(true);
    setStatus("");
    const results: boolean[] = [];
    for (const file of files) {
      const key = `${file.name}-${file.lastModified}`;
      setStatusByFile((current) => ({ ...current, [key]: "Enviando..." }));
      try {
        await api.uploadDocument(file);
        setStatusByFile((current) => ({ ...current, [key]: "Recebido; processamento iniciado." }));
        results.push(true);
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : "Não foi possível enviar o arquivo.";
        setStatusByFile((current) => ({ ...current, [key]: `Falha: ${message}` }));
        results.push(false);
      }
    }
    const succeeded = results.filter(Boolean).length;
    const failed = results.length - succeeded;
    setStatus(
      failed === 0
        ? isDemoMode()
          ? `${succeeded} arquivo(s) adicionado(s) à demonstração. Os arquivos não foram enviados.`
          : `${succeeded} arquivo(s) enviado(s) ao backend. O processamento continua em segundo plano.`
        : `${succeeded} arquivo(s) enviado(s); ${failed} falharam. Consulte o status de cada arquivo.`,
    );
    setBusy(false);
  }

  return (
    <PageLayout title="Enviar documentos" section="BIBLIOTECA" onLogout={onLogout}>
      <section className="dashboard-content">
        <h2>Upload de documentos</h2>
        <p>Selecione arquivos PDF, DOCX ou TXT. A seleção de arquivos não substitui a validação de segurança no servidor.</p>
        <form onSubmit={submit}>
          <UploadArea
            files={files}
            onFilesChanged={(selected) => { setFiles(selected); setStatus(""); setStatusByFile({}); }}
            statusByFile={statusByFile}
          />
          <button className="primary-button" disabled={!files.length || busy} type="submit">
            {busy ? "Enviando..." : "Enviar documentos"}
          </button>
        </form>
        <p aria-live="polite" role={status.includes("falharam") ? "alert" : "status"}>{status}</p>
        <p><Link to={appPath("/documents")}>Voltar à biblioteca</Link></p>
      </section>
    </PageLayout>
  );
}

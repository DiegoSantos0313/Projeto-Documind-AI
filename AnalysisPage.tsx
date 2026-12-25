import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PageLayout } from "../components/PageLayout";
import { api } from "../services/api";
import { appPath } from "../services/demo";
import type { DocumentItem } from "../types";

export function AnalysisPage({ onLogout }: { onLogout: () => void }) {
  const { documentId } = useParams();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.documents()
      .then((documents) => {
        if (active) setDocuments(documents);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar a análise.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const document = documents.find((item) => item.id === documentId) ?? null;

  return (
    <PageLayout title="Análise de documentos" section="INTELIGÊNCIA" onLogout={onLogout}>
      <section className="dashboard-content">
        <h2>Resultados da análise</h2>
        <p>Selecione um documento processado para consultar o resumo e as informações extraídas.</p>
        {error && <p role="alert">{error}</p>}
        {loading ? <p role="status">Carregando documentos...</p> : (
          <>
            <label htmlFor="analysis-document">Documento selecionado</label>
            <select id="analysis-document" name="document" value={documentId ?? ""} onChange={(event) => {
              navigate(event.target.value ? appPath(`/analysis/${event.target.value}`) : appPath("/analysis"));
            }}>
              <option value="">Selecione um documento</option>
              {documents.map((item) => <option key={item.id} value={item.id}>{item.original_filename}</option>)}
            </select>
            {document ? (
              <article aria-labelledby="analysis-title">
                <header>
                  <h3 id="analysis-title">{document.original_filename}</h3>
                  <p>{document.file_type.toUpperCase()} · enviado em{" "}
                    <time dateTime={document.created_at}>{new Date(document.created_at).toLocaleString("pt-BR")}</time>
                  </p>
                </header>
                <section aria-labelledby="analysis-status-heading">
                  <h4 id="analysis-status-heading">Status e classificação</h4>
                  <dl>
                    <dt>Processamento</dt><dd>{document.status}</dd>
                    <dt>Análise</dt><dd>{document.analysis_status}</dd>
                    <dt>Indexação</dt><dd>{document.embedding_status}</dd>
                    <dt>Categoria</dt><dd>{document.category ?? "Ainda não classificado"}</dd>
                  </dl>
                </section>
                <section aria-labelledby="analysis-summary-heading">
                  <h4 id="analysis-summary-heading">Resumo</h4>
                  <p>{document.summary ?? "Resumo ainda não disponível."}</p>
                </section>
                <section aria-labelledby="analysis-key-info-heading">
                  <h4 id="analysis-key-info-heading">Informações importantes extraídas</h4>
                  {document.key_information?.length ? (
                    <ul>{document.key_information.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                  ) : <p>Nenhuma informação estruturada disponível.</p>}
                </section>
              </article>
            ) : <p>Escolha um documento para exibir a análise.</p>}
          </>
        )}
        <p><Link to={appPath("/documents")}>Abrir biblioteca de documentos</Link></p>
      </section>
    </PageLayout>
  );
}

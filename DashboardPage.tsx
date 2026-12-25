import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AIQuickAssistant } from "../components/AIQuickAssistant";
import { DocumentCard } from "../components/DocumentCard";
import { PageLayout } from "../components/PageLayout";
import { api } from "../services/api";
import { appPath } from "../services/demo";
import type { DashboardData, DashboardPeriod, DocumentStatus, DocumentItem } from "../types";

const statusLabels: Record<string, string> = {
  pending: "Pendente",
  processing: "Em processamento",
  completed: "Concluído",
  failed: "Falhou",
};

interface DashboardPageProps {
  onLogout: () => void;
}

export function DashboardPage({ onLogout }: DashboardPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [recentDocuments, setRecentDocuments] = useState<DocumentItem[]>([]);
  const [documentsError, setDocumentsError] = useState("");
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [period, setPeriod] = useState<DashboardPeriod>("30d");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<DocumentStatus | "">("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api.documents()
      .then((documents) => {
        if (active) setRecentDocuments(documents.slice(0, 4));
      })
      .catch((reason: unknown) => {
        if (active) setDocumentsError(reason instanceof Error ? reason.message : "Não foi possível carregar os documentos recentes.");
      })
      .finally(() => {
        if (active) setDocumentsLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.dashboard({ period, category, status })
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar o painel.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [period, category, status]);

  const maxStatus = Math.max(1, ...(data?.status_counts.map((item) => item.count) ?? [0]));
  const maxCategory = Math.max(1, ...(data?.category_counts.map((item) => item.count) ?? [0]));
  const processedDocuments = data?.status_counts.find((item) => item.status === "completed")?.count ?? 0;

  return (
    <PageLayout title="Dashboard" section="VISÃO GERAL" onLogout={onLogout}>
      <section className="dashboard-content" aria-labelledby="dashboard-intro">
        <div className="dashboard-heading">
          <div><h2 id="dashboard-intro">Bem-vindo ao DocuMind AI</h2><p>Gerencie seus documentos, encontre informações importantes e utilize a inteligência artificial para analisar seus arquivos.</p></div>
          <button className="primary-button" onClick={() => navigate(appPath("/assistant"))} type="button">Abrir assistente <span aria-hidden="true">→</span></button>
        </div>
        <form className="dashboard-filters" aria-label="Filtros do dashboard">
          <label htmlFor="dashboard-period">Período
            <select id="dashboard-period" value={period} onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}>
              <option value="7d">Últimos 7 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="all">Todo o período</option>
            </select>
          </label>
          <label htmlFor="dashboard-category">Categoria
            <select id="dashboard-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Todas</option>
              {data?.category_counts.map((item) => <option value={item.category} key={item.category}>{item.category}</option>)}
            </select>
          </label>
          <label htmlFor="dashboard-status">Status
            <select id="dashboard-status" value={status} onChange={(event) => setStatus(event.target.value as DocumentStatus | "")}>
              <option value="">Todos</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </form>
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && !data ? (
          <p className="dashboard-state" role="status">Carregando indicadores...</p>
        ) : !error && data ? (
          <>
            <section className="metrics-grid dashboard-metrics" aria-label="Indicadores">
              <article className="metric-card"><div className="metric-icon documents" aria-hidden="true">DOC</div><div><span>Total de documentos</span><strong>{data.total_documents}</strong><small>No período e filtros selecionados</small></div></article>
              <article className="metric-card"><div className="metric-icon processed" aria-hidden="true">OK</div><div><span>Documentos processados</span><strong>{processedDocuments}</strong><small>Processamento concluído</small></div></article>
              <article className="metric-card"><div className="metric-icon analyses" aria-hidden="true">AI</div><div><span>Análises realizadas</span><strong>{data.analyses_completed}</strong><small>Análises concluídas no período</small></div></article>
              <article className="metric-card"><div className="metric-icon conversations" aria-hidden="true">CHAT</div><div>              <span>Conversas com a IA</span><strong>{data.assistant_conversations}</strong><small>Conversas ativas no período</small></div></article>            </section>
            <AIQuickAssistant />
            <section className="dashboard-charts" aria-label="Gráficos de documentos">
              <article className="dashboard-card">
                <header className="card-heading"><div><h2>Status dos documentos</h2><p>Distribuição no período</p></div></header>
                <ul className="bar-list">
                  {data.status_counts.map((item) => (
                    <li className="bar-item" key={item.status}>
                      <div className="bar-label"><span>{statusLabels[item.status] ?? item.status}</span><strong>{item.count}</strong></div>
                      <div className="bar-track" aria-hidden="true"><div className={`bar-fill status-${item.status}`} style={{ width: `${(item.count / maxStatus) * 100}%` }} /></div>
                    </li>
                  ))}
                  {!data.status_counts.some((item) => item.count) && <li className="empty-chart">Sem documentos neste período.</li>}
                </ul>
              </article>
              <article className="dashboard-card">
                <header className="card-heading"><div><h2>Documentos por categoria</h2><p>Classificação disponível</p></div></header>
                <ul className="bar-list">
                  {data.category_counts.slice(0, 6).map((item, index) => (
                    <li className="bar-item" key={item.category}>
                      <div className="bar-label"><span>{item.category}</span><strong>{item.count}</strong></div>
                      <div className="bar-track" aria-hidden="true"><div className={`bar-fill category-${index % 4}`} style={{ width: `${(item.count / maxCategory) * 100}%` }} /></div>
                    </li>
                  ))}
                  {!data.category_counts.length && <li className="empty-chart">Categorias aparecerão após a análise dos documentos.</li>}
                </ul>
              </article>
            </section>
            <section className="dashboard-card activity-card" aria-labelledby="recent-activity-title">
              <header className="card-heading"><div><h2 id="recent-activity-title">Atividades recentes</h2><p>Envios e consultas do período</p></div></header>
              {data.recent_activity.length ? (
                <ul className="activity-list">
                  {data.recent_activity.map((activity) => (
                    <li className="activity-row" key={`${activity.kind}-${activity.id}`}>
                      <div className="activity-copy"><strong>{activity.title}</strong><span>{activity.description}</span></div>
                      {activity.status && <span className={`status-tag ${activity.status}`}>{statusLabels[activity.status] ?? activity.status}</span>}
                      <time dateTime={activity.created_at}>{new Date(activity.created_at).toLocaleDateString("pt-BR")}</time>
                    </li>
                  ))}
                </ul>
              ) : <p className="empty-chart">Nenhuma atividade registrada neste período.</p>}
            </section>
            <section className="dashboard-card activity-card" aria-labelledby="recent-documents-title">
              <header className="card-heading recent-documents-heading">
                <div>
                  <h2 id="recent-documents-title">Documentos recentes</h2>
                  <p>Os arquivos mais recentes da sua biblioteca</p>
                </div>
                <button className="primary-button" type="button" onClick={() => navigate(appPath("/upload"))}>Enviar documento</button>
              </header>
              {documentsError && <p role="alert">{documentsError}</p>}
              {recentDocuments.length ? (
                <ul className="recent-document-list">
                  {recentDocuments.map((document) => (
                    <li key={document.id}><DocumentCard document={document} /></li>
                  ))}
                </ul>
              ) : documentsLoading ? <p role="status">Carregando documentos recentes...</p>
                : !documentsError ? <p className="empty-chart">Nenhum documento enviado ainda.</p> : null}
            </section>
            <section className="dashboard-card activity-card" aria-labelledby="platform-summary-title">
              <header className="card-heading">
                <div>
                  <h2 id="platform-summary-title">Resumo da plataforma</h2>
                  <p>Visão geral do período filtrado</p>
                </div>
              </header>
              <p>
                {data.total_documents} documento(s) estão dentro dos filtros selecionados;
                {" "}{processedDocuments} concluído(s), {data.assistant_queries} consulta(s) ao assistente
                e {(data.input_tokens + data.output_tokens).toLocaleString("pt-BR")} token(s) processado(s).
              </p>
            </section>
          </>
        ) : null}
        <p className="dashboard-footnote">Os dados são exclusivos da sua conta. Custos são estimativas e só aparecem quando as tarifas dos modelos estão configuradas.</p>
      </section>
    </PageLayout>
  );
}

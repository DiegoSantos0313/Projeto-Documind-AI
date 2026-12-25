import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageLayout } from "../components/PageLayout";
import { api } from "../services/api";
import { appPath } from "../services/demo";
import type { Conversation, DocumentItem } from "../types";

type Activity = {
  id: string;
  title: string;
  description: string;
  date: string;
  href: string;
};

export function HistoryPage({ onLogout }: { onLogout: () => void }) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.documents(), api.conversations()])
      .then(([documents, conversations]: [DocumentItem[], Conversation[]]) => {
        const documentsById = new Map(documents.map((document) => [document.id, document.original_filename]));
        const documentActivities = documents.map((document) => ({
          id: `document-${document.id}`,
          title: document.original_filename,
          description: `Documento enviado · ${document.file_type.toUpperCase()} · ${document.status}`,
          date: document.created_at,
          href: appPath(`/analysis/${document.id}`),
        }));
        const conversationActivities = conversations.map((conversation) => ({
          id: `conversation-${conversation.id}`,
          title: conversation.title,
          description: [
            `Consulta ao assistente · ${conversation.mode}`,
            conversation.document_ids.length
              ? `Documentos: ${conversation.document_ids.map((id) => documentsById.get(id) ?? "Documento indisponível").join(", ")}`
              : "Sem documentos vinculados",
          ].join(" · "),
          date: conversation.updated_at,
          href: appPath("/assistant"),
        }));
        if (active) {
          setActivities([...documentActivities, ...conversationActivities]
            .sort((left, right) => Date.parse(right.date) - Date.parse(left.date)));
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar o histórico.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <PageLayout title="Histórico de atividades" section="ATIVIDADES" onLogout={onLogout}>
      <section className="dashboard-content" aria-labelledby="history-heading">
        <h2 id="history-heading">Atividades da sua conta</h2>
        <p>Envios de documentos e conversas com o assistente.</p>
        {error && <p role="alert">{error}</p>}
        {loading ? <p role="status">Carregando atividades...</p> : activities.length ? (
          <ol className="activity-list">
            {activities.map((activity) => (
              <li className="activity-row" key={activity.id}>
                <div className="activity-copy">
                  <strong>{activity.title}</strong>
                  <span>{activity.description}</span>
                </div>
                <time dateTime={activity.date}>{new Date(activity.date).toLocaleString("pt-BR")}</time>
                <Link to={activity.href}>Abrir</Link>
              </li>
            ))}
          </ol>
        ) : !error ? <p>Nenhuma atividade registrada.</p> : null}
      </section>
    </PageLayout>
  );
}

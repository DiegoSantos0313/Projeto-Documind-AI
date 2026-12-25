import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { FormEvent } from "react";
import { ChatMessage } from "../components/ChatMessage";
import { PageLayout } from "../components/PageLayout";
import { api } from "../services/api";
import type {
  AssistantMode,
  Conversation,
  ConversationDetail,
  DocumentItem,
  Message,
} from "../types";

const questionSuggestions = [
  "Resuma o documento selecionado",
  "Encontre informações importantes",
  "Identifique os principais pontos",
  "Compare dois documentos",
  "Extraia dados específicos",
];

const modeLabels: Record<AssistantMode, string> = {
  chat: "Conversa",
  compare: "Comparar documentos",
  extract: "Extrair informações",
  report: "Gerar relatório",
};

interface AssistantPageProps {
  onLogout: () => void;
}

export function AssistantPage({ onLogout }: AssistantPageProps) {
  const [searchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<ConversationDetail | null>(null);
  const [mode, setMode] = useState<AssistantMode>("chat");
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const query = searchParams.get("q")?.trim();
    if (query) setDraft(query);
  }, [searchParams]);

  const refresh = useCallback(async () => {
    const [docs, history] = await Promise.all([api.documents(), api.conversations()]);
    setDocuments(docs);
    setConversations(history);
  }, []);

  useEffect(() => {
    refresh()
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Falha ao carregar os dados."))
      .finally(() => setLoading(false));
  }, [refresh]);

  async function openConversation(id: string) {
    setError("");
    try {
      const detail = await api.conversation(id);
      setActive(detail);
      setMode(detail.mode);
      setSelectedDocuments(detail.document_ids);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível abrir a conversa.");
    }
  }

  async function startConversation() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const conversation = await api.createConversation(selectedDocuments, mode);
      const detail: ConversationDetail = { ...conversation, messages: [] };
      const initialQuestion = draft.trim();
      setDraft("");
      if (initialQuestion.length >= 3) {
        const response = await api.sendMessage(conversation.id, initialQuestion);
        detail.messages = [
          {
            id: `pending-${Date.now()}`,
            role: "user",
            content: initialQuestion,
            citations: null,
            has_sufficient_evidence: null,
            feedback_positive: null,
            feedback_comment: null,
            created_at: new Date().toISOString(),
          },
          response,
        ];
      }
      setActive(detail);
      setConversations((items) => [conversation, ...items]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível iniciar a conversa.");
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || draft.trim().length < 3 || busy) return;
    const content = draft.trim();
    setDraft("");
    setBusy(true);
    setError("");
    try {
      const response = await api.sendMessage(active.id, content);
      setActive((current) => current ? {
        ...current,
        messages: [
          ...current.messages,
          {
            id: `pending-${Date.now()}`,
            role: "user",
            content,
            citations: null,
            has_sufficient_evidence: null,
            feedback_positive: null,
            feedback_comment: null,
            created_at: new Date().toISOString(),
          },
          response,
        ],
      } : current);
      await refresh();
    } catch (reason) {
      setDraft(content);
      setError(reason instanceof Error ? reason.message : "Não foi possível enviar a pergunta.");
    } finally {
      setBusy(false);
    }
  }

  async function submitFeedback(message: Message, positive: boolean) {
    try {
      await api.feedback(message.id, positive);
      setActive((current) => current ? {
        ...current,
        messages: current.messages.map((item) =>
          item.id === message.id ? { ...item, feedback_positive: positive } : item,
        ),
      } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível enviar o feedback.");
    }
  }

  const readyDocuments = documents.filter(
    (document) => document.status === "completed" && document.embedding_status === "completed",
  );
  const selectedNames = active?.document_ids.length
    ? readyDocuments.filter((document) => active.document_ids.includes(document.id)).map((document) => document.original_filename)
    : [];

  return (
    <PageLayout title={active?.title ?? "Assistente de documentos"} section="ASSISTENTE DE IA" onLogout={onLogout}>
      <section className="workspace" aria-label="Conversa com documentos">
        <aside aria-label="Histórico de conversas">
          <h2>Conversas anteriores</h2>
          <button type="button" onClick={() => { setActive(null); setMode("chat"); setSelectedDocuments([]); }}>
            Nova conversa
          </button>
          <nav>
            <ul>
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <button type="button" onClick={() => openConversation(conversation.id)}>{conversation.title}</button>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        {!active ? (
          <section className="welcome-panel" aria-labelledby="assistant-welcome-title">
            <h2 id="assistant-welcome-title">Seus documentos, em conversa.</h2>
            <p>Faça perguntas, compare arquivos ou peça uma extração baseada nas fontes.</p>
            <div className="setup-card">
              <label htmlFor="assistant-mode">O que você quer fazer?</label>
              <select id="assistant-mode" value={mode} onChange={(event) => {
                const value = event.target.value;
                if (value === "chat" || value === "compare" || value === "extract" || value === "report") {
                  setMode(value);
                }
              }}>
                {Object.entries(modeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
              <fieldset className="document-picker">
                <legend>Documentos para consulta</legend>
                <p>Sem seleção, a busca considera todos os seus documentos indexados.</p>
                {readyDocuments.length ? readyDocuments.map((document) => (
                  <label className="document-option" key={document.id}>
                    <input
                      type="checkbox"
                      checked={selectedDocuments.includes(document.id)}
                      onChange={(event) => setSelectedDocuments((items) =>
                        event.target.checked ? [...items, document.id] : items.filter((id) => id !== document.id),
                      )}
                    />
                    {document.original_filename}
                  </label>
                )) : <p>Nenhum documento pronto para consulta.</p>}
                {mode === "compare" && <p>Selecione pelo menos dois documentos para comparar.</p>}
              </fieldset>
              <div className="assistant-suggestions" aria-label="Sugestões de perguntas">
                {questionSuggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => setDraft(suggestion)}>{suggestion}</button>
                ))}
              </div>
              <label htmlFor="assistant-quick-question">Sua pergunta</label>
              <textarea
                id="assistant-quick-question"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Como posso ajudar?"
              />
              {busy && <p role="status">Preparando a consulta com seus documentos...</p>}
              <button
                className="primary-button"
                disabled={busy || (mode === "compare" && selectedDocuments.length < 2)}
                onClick={startConversation}
                type="button"
              >
                Começar conversa
              </button>
            </div>
            {!loading && !documents.length && <p>Envie documentos para começar a consultá-los.</p>}
          </section>
        ) : (
          <section className="chat-panel" aria-label={`Conversa: ${active.title}`}>
            <p>{modeLabels[active.mode]} · {selectedNames.length ? selectedNames.join(", ") : "Todos os documentos indexados"}</p>
            <ol className="messages" aria-live="polite">
              {!active.messages.length && <li><p>Faça sua primeira pergunta. As respostas incluem fontes.</p></li>}
              {active.messages.map((message) => (
                <ChatMessage key={message.id} message={message} onFeedback={submitFeedback} />
              ))}
              {busy && <li role="status">Consultando seus documentos...</li>}
            </ol>
            <form className="composer" onSubmit={sendMessage}>
              <label htmlFor="assistant-question">Sua pergunta</label>
              <textarea
                id="assistant-question"
                maxLength={2000}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Pergunte algo sobre seus documentos..."
                required
                rows={3}
                value={draft}
              />
              <p>As respostas são baseadas nos documentos selecionados.</p>
              <button className="primary-button" disabled={busy || draft.trim().length < 3} type="submit">Enviar pergunta</button>
            </form>
          </section>
        )}
        {error && <p className="toast-error" role="alert">{error}</p>}
      </section>
    </PageLayout>
  );
}

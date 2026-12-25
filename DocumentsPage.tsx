import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DocumentRow } from "../components/DocumentRow";
import { PageLayout } from "../components/PageLayout";
import { SearchBar } from "../components/SearchBar";
import { api } from "../services/api";
import { appPath } from "../services/demo";
import type { DocumentFileType, DocumentItem } from "../types";

export function DocumentsPage({ onLogout }: { onLogout: () => void }) {
  const [searchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [category, setCategory] = useState("");
  const [type, setType] = useState<DocumentFileType | "">("");
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSearch(searchParams.get("q") ?? "");
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    api.documents()
      .then((documents) => {
        if (active) setDocuments(documents);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar os documentos.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const categories = [...new Set(documents.map((document) => document.category).filter((value): value is string => Boolean(value)))];
  const filteredDocuments = useMemo(() => documents.filter((document) => (
    document.original_filename.toLowerCase().includes(search.trim().toLowerCase())
    && (!category || document.category === category)
    && (!type || document.file_type === type)
  )), [documents, search, category, type]);

  async function deleteDocument(document: DocumentItem) {
    if (!window.confirm(`Excluir "${document.original_filename}" permanentemente?`)) return;
    setDeletingId(document.id);
    setDeleteError("");
    try {
      await api.deleteDocument(document.id);
      setDocuments((current) => current.filter((item) => item.id !== document.id));
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : "Não foi possível excluir o documento.");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <PageLayout title="Biblioteca de documentos" section="DOCUMENTOS" onLogout={onLogout}>
      <section className="dashboard-content">
        <header className="dashboard-heading">
          <div><h2>Seus documentos</h2><p>Pesquise e filtre os arquivos da sua biblioteca.</p></div>
          <Link className="primary-button" to={appPath("/upload")}>Enviar documentos</Link>
        </header>
        <form className="dashboard-filters" role="search" onSubmit={(event) => event.preventDefault()}>
          <SearchBar onChange={setSearch} value={search} />
          <label htmlFor="document-category">Categoria
            <select id="document-category" onChange={(event) => setCategory(event.target.value)} value={category}>
              <option value="">Todas</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label htmlFor="document-type">Tipo
            <select id="document-type" onChange={(event) => {
              const value = event.target.value;
              setType(value === "pdf" || value === "docx" || value === "txt" ? value : "");
            }} value={type}>
              <option value="">Todos</option>
              <option value="pdf">PDF</option>
              <option value="docx">DOCX</option>
              <option value="txt">TXT</option>
            </select>
          </label>
        </form>
        {error && <p role="alert">{error}</p>}
        {deleteError && <p role="alert">{deleteError}</p>}
        {loading ? <p role="status">Carregando documentos...</p> : (
          <div className="document-table-container">
            <table>
              <caption>Documentos enviados e status do processamento</caption>
              <thead>
                <tr><th scope="col">Nome do arquivo</th><th scope="col">Tipo</th><th scope="col">Enviado em</th><th scope="col">Status</th><th scope="col">Ações</th></tr>
              </thead>
              <tbody>
                {filteredDocuments.map((document) => (
                  <DocumentRow
                    document={document}
                    key={document.id}
                    onDelete={deleteDocument}
                    deleting={deletingId === document.id}
                  />
                ))}
                {!filteredDocuments.length && (
                  <tr><td colSpan={5}>Nenhum documento corresponde à pesquisa.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PageLayout>
  );
}

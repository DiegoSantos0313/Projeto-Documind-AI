import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { api, authenticate } from "./services/api";

vi.mock("./services/api", () => ({
  api: {
    uploadDocument: vi.fn().mockResolvedValue({}),
    deleteDocument: vi.fn().mockResolvedValue(undefined),
    profile: vi.fn().mockResolvedValue({
      id: "user-id",
      name: "Test User",
      email: "user@example.com",
      created_at: "2026-01-01T00:00:00Z",
    }),
    updateProfile: vi.fn().mockResolvedValue({
      id: "user-id",
      name: "Test User",
      email: "user@example.com",
      created_at: "2026-01-01T00:00:00Z",
    }),
    changePassword: vi.fn().mockResolvedValue(undefined),
    requestPasswordReset: vi.fn().mockResolvedValue({
      message: "Se houver uma conta com esse e-mail, será enviado um link de redefinição.",
    }),
    resetPassword: vi.fn().mockResolvedValue(undefined),
    documents: vi.fn().mockResolvedValue([]),
    conversations: vi.fn().mockResolvedValue([]),
    dashboard: vi.fn().mockResolvedValue({
      period: "30d",
      category_filter: null,
      status_filter: null,
      total_documents: 2,
      analyses_completed: 1,
      status_counts: [
        { status: "pending", count: 1 },
        { status: "processing", count: 0 },
        { status: "completed", count: 1 },
        { status: "failed", count: 0 },
      ],
      category_counts: [{ category: "Contratos", count: 2 }],
      assistant_queries: 3,
      input_tokens: 1200,
      output_tokens: 450,
      estimated_cost_usd: "0.001000",
      recent_activity: [],
    }),
  },
  authenticate: vi.fn(),
  clearToken: vi.fn(),
  getToken: vi.fn(() => localStorage.getItem("test-token")),
}));

describe("App authentication", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("shows login form when there is no session", () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Entrar na sua conta" })).toBeInTheDocument();
    expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
  });

  it("opens a sample dashboard without registering or granting real account access", async () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Explorar demonstração" }));

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText(/Demonstração com dados fictícios/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Biblioteca de documentos" })).toHaveAttribute("href", "/demo/documents");
  });

  it("does not allow demo mode to bypass authentication on account routes", async () => {
    sessionStorage.setItem("documind.demoMode", "true");
    render(
      <MemoryRouter initialEntries={["/documents"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Entrar na sua conta" })).toBeInTheDocument();
  });

  it("ends the React session when the API reports an unauthorized response", async () => {
    localStorage.setItem("test-token", "session");
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <App />
      </MemoryRouter>,
    );

    window.dispatchEvent(new CustomEvent("documind:unauthorized"));

    expect(await screen.findByRole("heading", { name: "Entrar na sua conta" })).toBeInTheDocument();
  });

  it("provides the required registration fields", () => {
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Criar conta" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("required");
    expect(screen.getByLabelText("Confirme a senha")).toHaveAttribute("required");
  });

  it("registers the account through the API and enters the dashboard", async () => {
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Pessoa Teste" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "person@example.com" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "secure-password" } });
    fireEvent.change(screen.getByLabelText("Confirme a senha"), { target: { value: "secure-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(authenticate).toHaveBeenCalledWith("person@example.com", "secure-password", true, "Pessoa Teste");
  });

  it("provides a multi-file upload input for the supported document formats", () => {
    localStorage.setItem("test-token", "session");
    render(
      <MemoryRouter initialEntries={["/upload"]}>
        <App />
      </MemoryRouter>,
    );
    const fileInput = screen.getByLabelText("Arquivos para enviar");
    expect(fileInput).toHaveAttribute("type", "file");
    expect(fileInput).toHaveAttribute("multiple");
    expect(fileInput).toHaveAttribute("accept", expect.stringContaining(".pdf"));
    expect(fileInput).toHaveAttribute("accept", expect.stringContaining(".docx"));
    expect(fileInput).toHaveAttribute("accept", expect.stringContaining(".txt"));
  });

  it("requests password recovery through the backend", async () => {
    render(
      <MemoryRouter initialEntries={["/forgot-password"]}>
        <App />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "user@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar link de recuperação" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Se houver uma conta");
    expect(api.requestPasswordReset).toHaveBeenCalledWith("user@example.com");
  });

  it("loads and updates the account profile", async () => {
    localStorage.setItem("test-token", "session");
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByDisplayValue("Test User")).toBeInTheDocument();
    expect(screen.getByDisplayValue("user@example.com")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Updated User" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Perfil atualizado.");
    expect(api.updateProfile).toHaveBeenCalledWith({ name: "Updated User", email: "user@example.com" });
  });

  it("deletes a document after confirmation", async () => {
    localStorage.setItem("test-token", "session");
    vi.mocked(api.documents).mockResolvedValueOnce([{
      id: "document-id",
      original_filename: "report.txt",
      file_type: "txt",
      created_at: "2026-01-01T00:00:00Z",
      status: "completed",
      failure_reason: null,
      analysis_status: "completed",
      summary: null,
      category: null,
      key_information: null,
      embedding_status: "completed",
    }]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <MemoryRouter initialEntries={["/documents"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText("report.txt")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Nenhum documento corresponde à pesquisa.")).toBeInTheDocument();
    expect(api.deleteDocument).toHaveBeenCalledWith("document-id");
  });

  it("submits a password reset token from the email link", async () => {
    render(
      <MemoryRouter initialEntries={["/reset-password?token=reset-token-value"]}>
        <App />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "new-secure-password" } });
    fireEvent.change(screen.getByLabelText("Confirme a nova senha"), { target: { value: "new-secure-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Redefinir senha" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Senha redefinida");
    expect(api.resetPassword).toHaveBeenCalledWith("reset-token-value", "new-secure-password");
  });

  it("sends selected files to the backend upload endpoint", async () => {
    localStorage.setItem("test-token", "session");
    render(
      <MemoryRouter initialEntries={["/upload"]}>
        <App />
      </MemoryRouter>,
    );
    const file = new File(["document contents"], "report.txt", { type: "text/plain" });
    fireEvent.change(screen.getByLabelText("Arquivos para enviar"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar documentos" }));

    expect(await screen.findByText(/1 arquivo\(s\) enviado\(s\) ao backend/)).toBeInTheDocument();
    expect(api.uploadDocument).toHaveBeenCalledWith(file);
  });

  it.each([
    ["/documents", "Biblioteca de documentos"],
    ["/assistant", "Assistente de documentos"],
    ["/analysis", "Análise de documentos"],
    ["/history", "Histórico de atividades"],
    ["/settings", "Configurações"],
  ])("renders the %s page with its page heading", async (path, heading) => {
    localStorage.setItem("test-token", "session");
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Navegação principal" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("shows filtered document and AI usage indicators on the dashboard", async () => {
    localStorage.setItem("test-token", "session");
    vi.mocked(api.documents).mockResolvedValueOnce([{
      id: "document-id",
      original_filename: "report.txt",
      file_type: "txt",
      created_at: "2026-01-01T00:00:00Z",
      status: "completed",
      failure_reason: null,
      analysis_status: "completed",
      summary: "Resumo do documento",
      category: "Contratos",
      key_information: ["Prazo de vigência"],
      embedding_status: "completed",
    }]);
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <App />
      </MemoryRouter>,
    );
    const documentMetric = await screen.findByText("Total de documentos");
    expect(documentMetric.parentElement?.querySelector("strong")).toHaveTextContent("2");
    expect(screen.getByText("Conversas com a IA")).toBeInTheDocument();
    expect(screen.getAllByText("Contratos").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Período")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Documentos recentes" })).toBeInTheDocument();
    expect(await screen.findByText("report.txt")).toBeInTheDocument();
    expect(screen.getByText("Documentos processados").parentElement?.querySelector("strong")).toHaveTextContent("1");
    expect(screen.getByRole("link", { name: "Pular para o conteúdo principal" })).toHaveAttribute("href", "#main-content");
  });

  it("shows structured sections for a selected document analysis", async () => {
    localStorage.setItem("test-token", "session");
    vi.mocked(api.documents).mockResolvedValueOnce([{
      id: "document-id",
      original_filename: "report.txt",
      file_type: "txt",
      created_at: "2026-01-01T00:00:00Z",
      status: "completed",
      failure_reason: null,
      analysis_status: "completed",
      summary: "Resumo do documento",
      category: "Contratos",
      key_information: ["Prazo de vigência"],
      embedding_status: "completed",
    }]);
    render(
      <MemoryRouter initialEntries={["/analysis/document-id"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Resumo" })).toBeInTheDocument();
    expect(screen.getByText("Resumo do documento")).toBeInTheDocument();
    expect(screen.getByText("Prazo de vigência")).toBeInTheDocument();
    expect(screen.getByText("Indexação")).toBeInTheDocument();
  });

  it("shows document references for assistant activity in the history", async () => {
    localStorage.setItem("test-token", "session");
    vi.mocked(api.documents).mockResolvedValueOnce([{
      id: "document-id",
      original_filename: "report.txt",
      file_type: "txt",
      created_at: "2026-01-01T00:00:00Z",
      status: "completed",
      failure_reason: null,
      analysis_status: "completed",
      summary: null,
      category: null,
      key_information: null,
      embedding_status: "completed",
    }]);
    vi.mocked(api.conversations).mockResolvedValueOnce([{
      id: "conversation-id",
      title: "Dúvida sobre o prazo",
      document_ids: ["document-id"],
      mode: "chat",
      created_at: "2026-01-02T00:00:00Z",
      updated_at: "2026-01-02T00:00:00Z",
    }]);
    render(
      <MemoryRouter initialEntries={["/history"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Consulta ao assistente · chat · Documentos: report\.txt/)).toBeInTheDocument();
  });
});

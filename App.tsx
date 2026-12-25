import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { disableDemoMode, enableDemoMode, isDemoMode } from "./services/demo";
import { clearToken, getToken } from "./services/api";
import { AnalysisPage } from "./pages/AnalysisPage";
import { AssistantPage } from "./pages/AssistantPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { HistoryPage } from "./pages/HistoryPage";
import { LoginPage } from "./pages/LoginPage";
import { PasswordRecoveryPage } from "./pages/PasswordRecoveryPage";
import { RegisterPage } from "./pages/RegisterPage";
import { SettingsPage } from "./pages/SettingsPage";
import { UploadPage } from "./pages/UploadPage";

export default function App() {
  const [authenticated, setAuthenticated] = useState(Boolean(getToken()));
  const navigate = useNavigate();

  function logout() {
    disableDemoMode();
    clearToken();
    setAuthenticated(false);
  }

  function startDemo() {
    enableDemoMode();
    navigate("/demo/dashboard");
  }

  function exitDemo() {
    disableDemoMode();
    navigate("/login", { replace: true });
  }

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener("documind:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("documind:unauthorized", handleUnauthorized);
  }, []);

  const protectedPage = (page: ReactNode) => (
    authenticated ? page : <Navigate to="/login" replace />
  );
  const demoPage = (page: ReactNode) => (
    isDemoMode() ? page : <Navigate to="/login" replace />
  );

  return (
    <Routes>
      <Route path="/" element={<Navigate to={authenticated ? "/dashboard" : "/login"} replace />} />
      <Route path="/login" element={authenticated ? <Navigate to="/dashboard" replace /> : <LoginPage onLogin={() => setAuthenticated(true)} onDemo={startDemo} />} />
      <Route path="/register" element={authenticated ? <Navigate to="/dashboard" replace /> : <RegisterPage onRegister={() => setAuthenticated(true)} />} />
      <Route path="/forgot-password" element={authenticated ? <Navigate to="/dashboard" replace /> : <PasswordRecoveryPage />} />
      <Route path="/reset-password" element={authenticated ? <Navigate to="/dashboard" replace /> : <PasswordRecoveryPage />} />
      <Route path="/demo" element={<Navigate to={isDemoMode() ? "/demo/dashboard" : "/login"} replace />} />
      <Route path="/demo/dashboard" element={demoPage(<DashboardPage onLogout={exitDemo} />)} />
      <Route path="/demo/documents" element={demoPage(<DocumentsPage onLogout={exitDemo} />)} />
      <Route path="/demo/upload" element={demoPage(<UploadPage onLogout={exitDemo} />)} />
      <Route path="/demo/assistant" element={demoPage(<AssistantPage onLogout={exitDemo} />)} />
      <Route path="/demo/analysis" element={demoPage(<AnalysisPage onLogout={exitDemo} />)} />
      <Route path="/demo/analysis/:documentId" element={demoPage(<AnalysisPage onLogout={exitDemo} />)} />
      <Route path="/demo/history" element={demoPage(<HistoryPage onLogout={exitDemo} />)} />
      <Route path="/demo/settings" element={demoPage(<SettingsPage onLogout={exitDemo} />)} />
      <Route path="/dashboard" element={protectedPage(<DashboardPage onLogout={logout} />)} />
      <Route path="/documents" element={protectedPage(<DocumentsPage onLogout={logout} />)} />
      <Route path="/upload" element={protectedPage(<UploadPage onLogout={logout} />)} />
      <Route path="/assistant" element={protectedPage(<AssistantPage onLogout={logout} />)} />
      <Route path="/analysis" element={protectedPage(<AnalysisPage onLogout={logout} />)} />
      <Route path="/analysis/:documentId" element={protectedPage(<AnalysisPage onLogout={logout} />)} />
      <Route path="/history" element={protectedPage(<HistoryPage onLogout={logout} />)} />
      <Route path="/settings" element={protectedPage(<SettingsPage onLogout={logout} />)} />
      <Route path="*" element={<Navigate to={authenticated ? "/dashboard" : "/login"} replace />} />
    </Routes>
  );
}

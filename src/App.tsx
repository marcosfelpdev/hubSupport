import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { DashboardLayout } from "./layouts/DashboardLayout";

import LoginPage from "./pages/LoginPage";
import DashboardOverviewPage from "./pages/DashboardOverviewPage";
import CalendarPage from "./pages/CalendarPage";
import DashboardPage from "./pages/DashboardPage";
import PhoneFinderPage from "./pages/PhoneFinderPage";
import CallsPage from "./pages/CallsPage";
import TechnicianPage from "./pages/TechnicianPage";
import EmployeesPage from "./pages/EmployeesPage";
import ClientsPage from "./pages/ClientsPage";
import ClientProfilePage from "./pages/ClientProfilePage";
import SettingsPage from "./pages/SettingsPage";
import UserProfilePage from "./pages/UserProfilePage";

const PublicRecorderPage = lazy(() => import("./pages/PublicRecorderPage"));

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#f8f9fa] dark:bg-[#090d16]">
              <div className="spinner" style={{ width: "32px", height: "32px", borderWidth: "3px" }} />
            </div>
          }
        >
        <Routes>
          {/* Rota pública de login */}
          <Route path="/login" element={<LoginPage />} />

          {/* Ferramenta pública/externa de gravação de tela 100% local (sem login e sem upload) */}
          <Route path="/gravador" element={<PublicRecorderPage />} />
          <Route path="/recorder" element={<Navigate to="/gravador" replace />} />

          {/* Rota raiz redirecionando para o dashboard */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Rotas protegidas do Dashboard */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            {/* Menu Dashboard Geral */}
            <Route path="/dashboard" element={<DashboardOverviewPage />} />

            {/* Menu Calendário */}
            <Route path="/dashboard/calendario" element={<CalendarPage />} />

            {/* Menu Atendimentos (registro e feed diário) */}
            <Route path="/dashboard/atendimentos" element={<DashboardPage />} />

            {/* Menu Phone Finder */}
            <Route path="/dashboard/phone-finder" element={<PhoneFinderPage />} />

            {/* Menu Chamadas */}
            <Route path="/dashboard/chamadas" element={<CallsPage />} />
            
            <Route path="/dashboard/tecnico" element={<TechnicianPage />} />

            <Route
              path="/dashboard/funcionarios"
              element={
                <ProtectedRoute allowedRoles={["ADMIN"]}>
                  <EmployeesPage />
                </ProtectedRoute>
              }
            />

            {/* Menu Clientes */}
            <Route path="/dashboard/clientes" element={<ClientsPage />} />
            <Route path="/dashboard/clientes/:id" element={<ClientProfilePage />} />

            {/* Menu Configurações */}
            <Route path="/dashboard/configuracoes" element={<SettingsPage />} />

            {/* Perfil de Usuário (próprio ou de outro membro da equipe) */}
            <Route path="/dashboard/perfil" element={<UserProfilePage />} />
            <Route path="/dashboard/perfil/:id" element={<UserProfilePage />} />
          </Route>

          {/* Fallback 404 para rotas desconhecidas */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </ThemeProvider>
    </BrowserRouter>
  );
}
